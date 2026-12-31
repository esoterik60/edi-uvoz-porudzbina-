// Minimalan, strogi XML parser za EDI fajlove.
// Podrska: deklaracija, elementi, atributi, tekst, komentari, CDATA, entity reference.
// Nije dozvoljeno: DOCTYPE, ENTITY (XXE), tekst van korenovog elementa, visestruki koreni.

export class XmlError extends Error {}

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_.:-]*/;

function localName(name) {
  const i = name.indexOf(':');
  return i === -1 ? name : name.slice(i + 1);
}

export function parseXml(input) {
  if (typeof input !== 'string') throw new XmlError('Ulaz nije tekst');
  let text = input;
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const len = text.length;
  let pos = 0;

  const root = { name: '#document', attrs: {}, children: [], text: '' };
  const stack = [root];
  const top = () => stack[stack.length - 1];
  const fail = (msg) => {
    throw new XmlError(`${msg} (pozicija ${pos})`);
  };

  const decode = (s) =>
    s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);|&/g, (m, e) => {
      if (e === undefined) fail('Usamljen znak & u tekstu');
      if (e === 'amp') return '&';
      if (e === 'lt') return '<';
      if (e === 'gt') return '>';
      if (e === 'quot') return '"';
      if (e === 'apos') return "'";
      if (e[0] === '#') {
        const code = e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        if (!Number.isFinite(code) || code < 1 || code > 0x10ffff) fail('Neispravna brojevna entity referenca');
        return String.fromCodePoint(code);
      }
      fail(`Nepoznata entity referenca &${e};`);
    });

  while (pos < len) {
    const lt = text.indexOf('<', pos);
    if (lt === -1) {
      const chunk = text.slice(pos);
      if (stack.length === 1) {
        if (chunk.trim() !== '') fail('Tekst van korenovog elementa');
      } else {
        top().text += decode(chunk);
      }
      pos = len;
      break;
    }
    if (lt > pos) {
      const chunk = text.slice(pos, lt);
      if (stack.length === 1) {
        if (chunk.trim() !== '') fail('Tekst van korenovog elementa');
      } else {
        if (chunk.includes(']]>')) fail('Znak ]] > u tekstu van CDATA');
        top().text += decode(chunk);
      }
      pos = lt;
    }
    if (text.startsWith('<!--', pos)) {
      const end = text.indexOf('-->', pos + 4);
      if (end === -1) fail('Nezatvoren komentar');
      if (text.slice(pos + 4, end).includes('--')) fail('Dvostruka crta u komentaru');
      pos = end + 3;
      continue;
    }
    if (text.startsWith('<![CDATA[', pos)) {
      const end = text.indexOf(']]>', pos + 9);
      if (end === -1) fail('Nezatvoren CDATA');
      if (stack.length === 1) fail('CDATA van elementa');
      top().text += text.slice(pos + 9, end);
      pos = end + 3;
      continue;
    }
    if (text.startsWith('<!', pos)) fail('DOCTYPE i druge deklaracije nisu dozvoljene');
    if (text.startsWith('<?', pos)) {
      const end = text.indexOf('?>', pos + 2);
      if (end === -1) fail('Nezatvoren processing instruction');
      pos = end + 2;
      continue;
    }
    if (text.startsWith('</', pos)) {
      pos += 2;
      const m = NAME_RE.exec(text.slice(pos));
      if (!m) fail('Neispravno zatvaranje elementa');
      const name = localName(m[0]);
      pos += m[0].length;
      while (pos < len && /\s/.test(text[pos])) pos++;
      if (text[pos] !== '>') fail('Ocekivan znak >');
      pos++;
      if (stack.length === 1) fail(`Zatvoren element </${name}> bez otvaranja`);
      const open = stack.pop();
      if (open.name !== name) fail(`Element <${open.name}> je zatvoren kao </${name}>`);
      continue;
    }

    // pocetak elementa
    pos += 1;
    const m = NAME_RE.exec(text.slice(pos));
    if (!m) fail('Neispravno ime elementa');
    const name = localName(m[0]);
    pos += m[0].length;
    const node = { name, attrs: {}, children: [], text: '' };
    let selfClose = false;
    for (;;) {
      while (pos < len && /\s/.test(text[pos])) pos++;
      if (pos >= len) fail(`Nezatvoren element <${name}>`);
      if (text[pos] === '>') {
        pos++;
        break;
      }
      if (text.startsWith('/>', pos)) {
        pos += 2;
        selfClose = true;
        break;
      }
      const am = NAME_RE.exec(text.slice(pos));
      if (!am) fail(`Neispravan atribut u <${name}>`);
      const an = localName(am[0]);
      pos += am[0].length;
      while (pos < len && /\s/.test(text[pos])) pos++;
      if (text[pos] !== '=') fail(`Atribut ${an} nema vrednost`);
      pos++;
      while (pos < len && /\s/.test(text[pos])) pos++;
      const q = text[pos];
      if (q !== '"' && q !== "'") fail(`Atribut ${an} mora biti pod navodnicima`);
      const end = text.indexOf(q, pos + 1);
      if (end === -1) fail(`Nezatvoren atribut ${an}`);
      node.attrs[an] = decode(text.slice(pos + 1, end));
      pos = end + 1;
    }
    top().children.push(node);
    if (stack.length === 1 && top().children.length > 1) fail('Dokument sme imati samo jedan korenovi element');
    if (!selfClose) stack.push(node);
  }

  if (stack.length !== 1) fail(`Element <${top().name}> nije zatvoren`);
  if (root.children.length !== 1) fail('Dokument mora imati tacno jedan korenovi element');
  return root.children[0];
}
