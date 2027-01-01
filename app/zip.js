// A .zip of files that are packed already (Word, Excel, PowerPoint and PDF files are), so they're only put one after the other.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
/** `files`: [name, bytes, time]. */
export function zipSync(files) {
  const parts = []; const index = []; let at = 0;
  const put = (list, sig, fields) => { const v = new DataView(new ArrayBuffer(4 + fields.reduce((n, [s]) => n + s, 0))); v.setUint32(0, sig, true); let i = 4; for (const [s, x] of fields) { if (s === 2) v.setUint16(i, x, true); else v.setUint32(i, x, true); i += s; } list.push(new Uint8Array(v.buffer)); return v.byteLength; };
  for (const [name, data, when] of files) {
    const n = new TextEncoder().encode(name); const d = new Date(when); const sum = crc(data); const start = at;
    const same = [[2, 20], [2, 0x800], [2, 0], [2, (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)], [2, ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()], [4, sum], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    at += put(parts, 0x04034b50, same) + n.length + data.length; parts.push(n, data);
    put(index, 0x02014b50, [[2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, start]]); index.push(n);
  }
  const size = index.reduce((n, x) => n + x.length, 0);
  parts.push(...index); put(parts, 0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]]);
  const out = new Uint8Array(at + size + 22); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; }
  return out;
}
