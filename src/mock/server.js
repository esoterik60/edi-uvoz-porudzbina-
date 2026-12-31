// HTTP server za mock Odoo (JSON-2 API na /json/2/<model>/<method>).
import http from 'node:http';
import { createMockOdoo, MockOdooError } from './odoo_mock.js';

const sendJson = (res, status, data) => {
  const text = JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) });
  res.end(text);
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new MockOdooError('ValidationError', 'Telo zahteva nije ispravan JSON'));
      }
    });
    req.on('error', reject);
  });

export async function startMockServer({ port = 0, apiKey = 'demo-api-key', db = 'odoo', now } = {}) {
  const mock = createMockOdoo({ apiKey, db, now });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    try {
      if (req.method === 'GET' && url.pathname === '/mock/state') return sendJson(res, 200, mock.state);
      if (req.method === 'POST' && url.pathname === '/mock/reset') {
        mock.reset();
        mock.configure({ failEmail: false });
        return sendJson(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/mock/config') {
        mock.configure(await readJson(req));
        return sendJson(res, 200, { ok: true });
      }
      const m = /^\/json\/2\/([^/]+)\/([^/]+)$/.exec(url.pathname);
      if (req.method === 'POST' && m) {
        if (req.headers['authorization'] !== `Bearer ${apiKey}`) {
          return sendJson(res, 401, { name: 'odoo.exceptions.AccessError', message: 'Invalid apikey' });
        }
        const body = await readJson(req);
        const out = mock.handleJson2(decodeURIComponent(m[1]), decodeURIComponent(m[2]), body);
        return sendJson(res, 200, out);
      }
      return sendJson(res, 404, { name: 'werkzeug.exceptions.NotFound', message: 'Not found' });
    } catch (e) {
      if (e instanceof MockOdooError) {
        return sendJson(res, 400, { name: `odoo.exceptions.${e.kind}`, message: e.message });
      }
      return sendJson(res, 500, { name: 'odoo.exceptions.ServerError', message: e.message });
    }
  });

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}`,
    mock,
    get state() {
      return mock.state;
    },
    reset: () => {
      mock.reset();
      mock.configure({ failEmail: false });
    },
    configure: (cfg) => mock.configure(cfg),
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      }),
  };
}
