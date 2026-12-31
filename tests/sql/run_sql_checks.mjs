// SQL provere nad lokalnim SQL ogledalom.
// Tok: uvezi sve fajlove iz edi/valid i edi/invalid u mock Odoo + SQLite ogledalo, pa pokreni svaki *.sql.
// Ocekivanje za svaki upit: 0 redova (upit vraca prekrsaje). Prazan rezultat = PASS.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startEnv, clock, readEdi } from '../helpers.mjs';
import { importOrder } from '../../src/importer.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

const env = await startEnv();

const validFiles = fs.readdirSync(path.join(ROOT, 'edi/valid')).filter((f) => f.endsWith('.xml')).sort();
const invalidFiles = fs.readdirSync(path.join(ROOT, 'edi/invalid')).filter((f) => f.endsWith('.xml')).sort();

for (const file of [...validFiles, ...invalidFiles]) {
  const dir = validFiles.includes(file) ? 'edi/valid' : 'edi/invalid';
  await importOrder(readEdi(`${dir}/${file}`), { odoo: env.odoo, clock, mirror: env.mirror, fileName: file });
}

const count = (table) => env.mirror.db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
const imported = count('sales_order');
const rejected = env.mirror.db.prepare("SELECT COUNT(*) AS c FROM import_log WHERE status = 'rejected'").get().c;
const lines = count('sales_order_line');

console.log(`Priprema: uvezeno ${imported} porudzbina (${lines} stavki), odbijeno ${rejected} fajlova`);

let failures = 0;
const expect = (label, actual, wanted) => {
  const ok = actual === wanted;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  priprema: ${label} = ${actual} (ocekivano ${wanted})`);
};
expect('broj uvezenih porudzbina', imported, validFiles.length);
expect('broj odbijenih fajlova', rejected, invalidFiles.length);
expect('broj stavki', lines, 3 + 3 + 4);
expect('ukupan iznos svih porudzbina', env.mirror.db.prepare('SELECT ROUND(SUM(total), 2) AS s FROM sales_order').get().s, 15820 + 16350 + 35000);

const sqlFiles = fs.readdirSync(HERE).filter((f) => f.endsWith('.sql')).sort();
for (const file of sqlFiles) {
  const sql = fs.readFileSync(path.join(HERE, file), 'utf8');
  const rows = env.mirror.db.prepare(sql).all();
  const ok = rows.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  SQL ${file}${ok ? ' (0 prekrsaja)' : ` (${rows.length} prekrsaja: ${JSON.stringify(rows)})`}`);
}

await env.mock.close();
env.mirror.close();

console.log(failures === 0 ? '\nSve SQL provere su prosle.' : `\n${failures} SQL provera nije proslo.`);
process.exit(failures === 0 ? 0 : 1);
