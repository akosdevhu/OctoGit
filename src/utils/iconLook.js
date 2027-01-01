// Az ikon elemzése: hol van benne ténylegesen rajz, és milyen színű a háttere.
// Eredmény: { w, h, x, y, bw, bh, bg }  (x, y, bw, bh: a látható rész aránya a képen belül; bg: '' ha nincs háttere)

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function fromBase64(str) {
  const s = str.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let acc = 0;
  let bits = 0;
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    acc = ((acc << 6) | B64.indexOf(s[i])) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[n++] = (acc >> bits) & 255;
    }
  }
  return out;
}

// Deflate kicsomagolás (a PNG képadatai így vannak tömörítve).
function inflate(src, size) {
  const out = new Uint8Array(size);
  let pos = 2; // zlib fejléc
  let bitBuf = 0;
  let bitCnt = 0;
  let n = 0;
  const bits = (need) => {
    while (bitCnt < need) {
      if (pos >= src.length) throw new Error('eof');
      bitBuf |= src[pos++] << bitCnt;
      bitCnt += 8;
    }
    const v = bitBuf & ((1 << need) - 1);
    bitBuf >>>= need;
    bitCnt -= need;
    return v;
  };
  const tree = (lengths) => {
    const count = new Array(16).fill(0);
    lengths.forEach((l) => (count[l] += 1));
    count[0] = 0;
    const offs = [0, 0];
    for (let i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
    const symbols = [];
    lengths.forEach((l, s) => {
      if (l) symbols[offs[l]++] = s;
    });
    return { count, symbols };
  };
  const decode = (t) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = t.count[len];
      if (code - first < c) return t.symbols[index + code - first];
      index += c;
      first = (first + c) << 1;
      code <<= 1;
    }
    throw new Error('code');
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      bitBuf = 0;
      bitCnt = 0;
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      out.set(src.subarray(pos, pos + len), n);
      pos += len;
      n += len;
      continue;
    }
    if (type === 3) throw new Error('block');
    let lit;
    let dist;
    if (type === 1) {
      lit = tree(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = tree(new Array(30).fill(5));
    } else {
      const nl = bits(5) + 257;
      const nd = bits(5) + 1;
      const nc = bits(4) + 4;
      const cl = new Array(19).fill(0);
      for (let i = 0; i < nc; i++) cl[ORDER[i]] = bits(3);
      const ct = tree(cl);
      const all = [];
      while (all.length < nl + nd) {
        const s = decode(ct);
        if (s < 16) {
          all.push(s);
          continue;
        }
        const val = s === 16 ? all[all.length - 1] : 0;
        let rep = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
        while (rep--) all.push(val);
      }
      lit = tree(all.slice(0, nl));
      dist = tree(all.slice(nl));
    }
    for (;;) {
      const s = decode(lit);
      if (s === 256) break;
      if (s < 256) {
        out[n++] = s;
        continue;
      }
      let len = LB[s - 257] + bits(LE[s - 257]);
      const d = decode(dist);
      const back = DB[d] + bits(d < 4 ? 0 : (d >> 1) - 1);
      while (len--) {
        out[n] = out[n - back];
        n++;
      }
    }
  }
  return out;
}

// PNG -> { w, h, px: RGBA }. Váltott soros (interlaced) vagy túl nagy képnél null.
function decodePng(data) {
  if (data[0] !== 137 || data[1] !== 80) return null;
  const u32 = (p) => ((data[p] << 24) | (data[p + 1] << 16) | (data[p + 2] << 8) | data[p + 3]) >>> 0;
  let w = 0;
  let h = 0;
  let depth = 8;
  let type = 6;
  let plte = null;
  let trns = null;
  const parts = [];
  for (let p = 8; p + 8 <= data.length; ) {
    const len = u32(p);
    const name = String.fromCharCode(data[p + 4], data[p + 5], data[p + 6], data[p + 7]);
    const body = data.subarray(p + 8, p + 8 + len);
    if (name === 'IHDR') {
      w = u32(p + 8);
      h = u32(p + 12);
      depth = body[8];
      type = body[9];
      if (body[12] || w * h > 1100000) return null;
    } else if (name === 'PLTE') plte = body;
    else if (name === 'tRNS') trns = body;
    else if (name === 'IDAT') parts.push(body);
    else if (name === 'IEND') break;
    p += len + 12;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!w || !h || !ch) return null;
  const zipped = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
  parts.reduce((at, b) => (zipped.set(b, at), at + b.length), 0);
  const row = Math.ceil((w * ch * depth) / 8);
  const bpp = Math.max(1, (ch * depth) >> 3);
  const raw = inflate(zipped, (row + 1) * h);
  const px = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(row);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (row + 1)];
    const cur = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const q = a + b - c;
        const pa = Math.abs(q - a);
        const pb = Math.abs(q - b);
        const pc = Math.abs(q - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = (cur[i] + add) & 255;
    }
    prev = cur;
    const sample = (i) => {
      if (depth === 8) return cur[i];
      if (depth === 16) return cur[i * 2];
      return (cur[(i * depth) >> 3] >> (8 - depth - ((i * depth) & 7))) & ((1 << depth) - 1);
    };
    const scale = type !== 3 && depth < 8 ? 255 / ((1 << depth) - 1) : 1;
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const s = x * ch;
      let r;
      let g;
      let b;
      let a = 255;
      if (type === 3) {
        const k = sample(s);
        r = plte[k * 3];
        g = plte[k * 3 + 1];
        b = plte[k * 3 + 2];
        if (trns && k < trns.length) a = trns[k];
      } else if (type === 0 || type === 4) {
        r = g = b = sample(s) * scale;
        if (type === 4) a = sample(s + 1);
      } else {
        r = sample(s);
        g = sample(s + 1);
        b = sample(s + 2);
        if (type === 6) a = sample(s + 3);
      }
      px[o] = r;
      px[o + 1] = g;
      px[o + 2] = b;
      px[o + 3] = a;
    }
  }
  return { w, h, px };
}

const hex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

export function analyzePng(base64) {
  const img = decodePng(fromBase64(base64));
  if (!img) return null;
  const { w, h, px } = img;
  const alpha = (x, y) => px[(y * w + x) * 4 + 3];
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  let filled = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (alpha(x, y) <= 24) continue;
      filled++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const look = { w, h, x: x0 / w, y: y0 / h, bw: bw / w, bh: bh / h, bg: '' };
  // Ha a rajz a befoglaló téglalapnak csak kis részét fedi, az egy átlátszó logó, nincs háttere.
  if (filled / (bw * bh) < 0.6) return look;

  // A látható rész pereméről veszünk mintát (lekerekített és kör alakú ikonnál is jó).
  const buckets = new Map();
  const total = [0, 0, 0];
  let count = 0;
  const add = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || alpha(x, y) < 200) return;
    const o = (y * w + x) * 4;
    const rgb = [px[o], px[o + 1], px[o + 2]];
    const key = ((rgb[0] >> 4) << 8) | ((rgb[1] >> 4) << 4) | (rgb[2] >> 4);
    const b = buckets.get(key) || { n: 0, sum: [0, 0, 0] };
    b.n++;
    count++;
    for (let i = 0; i < 3; i++) {
      b.sum[i] += rgb[i];
      total[i] += rgb[i];
    }
    buckets.set(key, b);
  };
  const inset = Math.min(2, Math.floor(Math.min(bw, bh) / 8));
  for (let y = y0; y <= y1; y++) {
    let l = x0;
    let r = x1;
    while (l < x1 && alpha(l, y) <= 24) l++;
    while (r > x0 && alpha(r, y) <= 24) r--;
    add(l + inset, y);
    add(r - inset, y);
  }
  for (let x = x0; x <= x1; x++) {
    let t = y0;
    let b = y1;
    while (t < y1 && alpha(x, t) <= 24) t++;
    while (b > y0 && alpha(x, b) <= 24) b--;
    add(x, t + inset);
    add(x, b - inset);
  }
  if (!count) return look;
  const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  // Egyszínű háttérnél a leggyakoribb szín, átmenetesnél a perem átlaga.
  look.bg = top.n / count >= 0.35 ? hex(top.sum.map((v) => v / top.n)) : hex(total.map((v) => v / count));
  return look;
}

// SVG: a teljes vásznat lefedő téglalap színe a háttér.
export function analyzeSvg(xml) {
  const box = (xml.match(/viewBox\s*=\s*["']([^"']+)["']/) || [])[1];
  const [, , vw, vh] = box ? box.trim().split(/[\s,]+/).map(Number) : [];
  for (const rect of xml.match(/<rect\b[^>]*>/g) || []) {
    const attr = (n) => (rect.match(new RegExp(`\\s${n}\\s*=\\s*["']([^"']+)["']`)) || [])[1];
    const full = (v, size) => v === '100%' || (size && Number(v) >= size);
    const fill = attr('fill');
    if (full(attr('width'), vw) && full(attr('height'), vh) && fill && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(fill)) {
      return { w: 1, h: 1, x: 0, y: 0, bw: 1, bh: 1, bg: fill };
    }
  }
  return null;
}
