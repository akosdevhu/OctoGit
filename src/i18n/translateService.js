export const TR_CACHE = new Map();

export const TR_BUSY = new Map();

export const TRMD = new Map();

export const TRMD_BUSY = new Map();

export const TRMD_FAIL = new Set();

export const TRMD_ERR = new Map();

const TR_LET = /[A-Za-z\u00C0-\u024F\u0370-\u1FFF\u3040-\uFFEF]/;

let trActive = 0;

let trLastStart = 0;

let trCooldownUntil = 0;

const trSleep = (ms) => new Promise((r) => setTimeout(r, ms));

const trQueue = [];

function trPump() {
  while (trActive < 3 && trQueue.length) {
    const j = trQueue.shift();
    trActive++;
    (async () => {
      const slot = Math.max(Date.now(), trLastStart + 200);
      trLastStart = slot;
      if (slot > Date.now()) await trSleep(slot - Date.now());
      return j.fn();
    })()
      .then(j.res, j.rej)
      .then(() => {
        trActive--;
        trPump();
      });
  }
}

const trRun = (fn) =>
  new Promise((res, rej) => {
    trQueue.push({ fn, res, rej });
    trPump();
  });

async function gtx(text, lang) {
  const base = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=${lang}`;
  const call = async (fn) => {
    let res;
    for (let i = 0; i < 4; i++) {
      const wait = trCooldownUntil - Date.now();
      if (wait > 0) await trSleep(wait);
      res = await fn();
      if (res.status !== 429) break;
      trCooldownUntil = Date.now() + 1500 * Math.pow(2, i);
    }
    if (!res.ok) throw new Error(String(res.status));
    return res;
  };
  try {
    let res;
    try {
      res = await call(() =>
        fetch(base, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: `q=${encodeURIComponent(text)}`,
        })
      );
    } catch (e) {
      const url = `${base}&q=${encodeURIComponent(text)}`;
      if (url.length > 7500) throw e;
      res = await call(() => fetch(url));
    }
    const d = await res.json();
    const segs = (d[0] || []).filter(Boolean).map((x) => [x[0] || '', x[1] || '']);
    return { text: segs.map((x) => x[0]).join(''), src: d[2] || '', segs };
  } catch (e1) {
    const url2 = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=${lang}&q=${encodeURIComponent(text)}`;
    if (url2.length > 7500) throw e1;
    try {
      const res = await call(() => fetch(url2));
      const d = await res.json();
      if (d && Array.isArray(d.sentences)) {
        const segs = d.sentences.map((x) => [(x && x.trans) || '', (x && x.orig) || '']);
        return { text: segs.map((x) => x[0]).join(''), src: d.src || '', segs };
      }
      throw new Error('bad_format');
    } catch (e2) {
      throw new Error(`${(e1 && e1.message) || e1} / ${(e2 && e2.message) || e2}`);
    }
  }
}

function alignSegs(lines, segs) {
  const n = lines.length;
  const starts = [];
  let pos = 0;
  lines.forEach((l) => {
    starts.push(pos);
    pos += l.length + 1;
  });
  const total = pos - 1;
  const out = lines.map(() => '');
  const cov = lines.map(() => 0);
  const bad = lines.map(() => false);
  let off = 0;
  for (let q = 0; q < segs.length; q++) {
    const orig = String(segs[q][1] || '');
    const tr = String(segs[q][0] || '');
    const lead = orig.match(/^\n*/)[0].length;
    const core = orig.slice(lead).replace(/\n+$/, '');
    const st = off + lead;
    const en = st + core.length;
    off += orig.length;
    if (!core.length) continue;
    let k = n - 1;
    while (k > 0 && starts[k] > st) k--;
    if (en <= starts[k] + lines[k].length) {
      out[k] += tr.replace(/\n+$/, '').replace(/\n/g, ' ');
      cov[k] += core.length;
    } else {
      let e = k;
      while (e < n - 1 && starts[e + 1] < en) e++;
      for (let i = k; i <= e; i++) bad[i] = true;
    }
  }
  if (off < total - 2 || off > total + 2) return lines.map(() => null);
  return lines.map((l, i) => (!bad[i] && cov[i] === l.length && out[i].trim() ? out[i].trim() : null));
}

export async function translatePlain(text, lang) {
  if (!TR_LET.test(text)) return text;
  const r = await trRun(() => gtx(text.slice(0, 4000), lang));
  return !r.text || r.src === lang ? text : r.text;
}

export async function translateMd(text, lang) {
  const toks = [];
  const put = (s, k) => {
    toks.push({ s, k: k || 'x' });
    return `\u27E6${toks.length - 1}\u27E7`;
  };
  const g = String(text)
    .replace(/\r/g, '')
    .replace(/<!--[\s\S]*?-->/g, (m) => put(m))
    .replace(/<\/?[A-Za-z][^<>]*>/g, (m) => put(m));
  const lines = g.split('\n');
  const rows = [];
  const jobs = [];
  const heads = [];
  const addJob = (b) => {
    jobs.push(b);
    return { j: jobs.length - 1 };
  };
  const prep = (body) => {
    const b = body
      .replace(/!\[[^\]]*\]\([^)]*\)/g, (m) => put(m))
      .replace(/\[\^[^\]]+\]/g, (m) => put(m))
      .replace(/\[![A-Za-z]+\]/g, (m) => put(m))
      .replace(/`[^`\n]+`/g, (m) => put(m))
      .replace(/\[([^\]]*)\]\(([^)]*)\)/g, (m, a, u) => `${put('[', 'o')}${a}${put(`](${u})`, 'c')}`)
      .replace(/https?:\/\/[^\s)\]]+/g, (m) => put(m))
      .replace(/&[A-Za-z#0-9]+;/g, (m) => put(m))
      .replace(/:[a-z0-9_+-]+:/g, (m) => put(m));
    return TR_LET.test(b.replace(/\u27E6\d+\u27E7/g, '')) ? b : null;
  };
  const sepRe = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  const refRe = /^\s*\[[^\]]+\]:\s+\S/;
  const preRe = /^(\s*(?:>\s*)*(?:(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?(?:#{1,6}\s+)?)([\s\S]*?)(\s*)$/;
  let fence = null;
  let prevBlank = true;
  let ind = false;
  lines.forEach((line) => {
    const fm = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      rows.push([line]);
      if (fm && fm[1][0] === fence[0] && fm[1].length >= fence.length) fence = null;
      prevBlank = false;
      return;
    }
    if (fm) {
      fence = fm[1];
      rows.push([line]);
      prevBlank = false;
      return;
    }
    if (!line.trim()) {
      rows.push([line]);
      prevBlank = true;
      return;
    }
    if (/^( {4}|\t)/.test(line) && (ind || (prevBlank && !/^\s*([-*+]|\d+[.)])\s/.test(line)))) {
      ind = true;
      rows.push([line]);
      prevBlank = false;
      return;
    }
    ind = false;
    prevBlank = false;
    if (sepRe.test(line) || refRe.test(line)) {
      rows.push([line]);
      return;
    }
    const t = line.trim();
    if (t.length > 2 && t.includes('|') && (t.startsWith('|') || t.endsWith('|'))) {
      const safe = line.replace(/\\\|/g, (m) => put(m));
      const row = [];
      safe.split('|').forEach((c, ci) => {
        if (ci > 0) row.push('|');
        const m = c.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const b = m[2] ? prep(m[2]) : null;
        if (b === null) row.push(c);
        else row.push(m[1], addJob(b), m[3]);
      });
      rows.push(row);
      return;
    }
    const m = line.match(preRe);
    const b = prep(m[2]);
    if (b === null) {
      rows.push([line]);
      return;
    }
    const ref = addJob(b);
    if (m[1].indexOf('#') !== -1) heads.push({ j: ref.j, orig: b });
    rows.push([m[1], ref, m[3]]);
  });

  const res = new Array(jobs.length).fill(null);
  const chunks = [];
  let cur = [];
  let len = 0;
  jobs.forEach((b, idx) => {
    if (len + b.length > 3000 && cur.length) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(idx);
    len += b.length + 1;
  });
  if (cur.length) chunks.push(cur);
  let failedReq = 0;
  let lastErr = '';
  await Promise.all(
    chunks.map(async (ids) => {
      try {
        const texts = ids.map((i) => jobs[i]);
        const r = await trRun(() => gtx(texts.join('\n'), lang));
        if (r.src === lang) return;
        const parts = r.text.split('\n');
        if (parts.length === ids.length) {
          ids.forEach((id, k) => {
            res[id] = parts[k];
          });
          return;
        }
        const al = alignSegs(texts, r.segs || []);
        ids.forEach((id, k) => {
          if (al[k] != null) res[id] = al[k];
        });
      } catch (e) {
        failedReq++;
        lastErr = String((e && e.message) || e);
      }
    })
  );
  if (jobs.length && failedReq > 0 && res.every((x) => x == null)) throw new Error(lastErr || 'translate_failed');
  const idsOf = (s) => (s.match(/\u27E6\s*\d+\s*\u27E7/g) || []).map((x) => x.replace(/\D/g, '')).sort().join(',');
  const fix = (s) => s.replace(/\*\*\s*([^*]+?)\s*\*\*/g, '**$1**').replace(/~~\s*([^~]+?)\s*~~/g, '~~$1~~').trim();
  const finalJob = jobs.map((b, i) => (res[i] != null && idsOf(res[i]) === idsOf(b) ? fix(res[i]) : b));
  const restore = (s) =>
    s.replace(/(\s*)\u27E6\s*(\d+)\s*\u27E7(\s*)/g, (mm, a, n, b2) => {
      const tk = toks[+n];
      if (!tk) return mm;
      return tk.k === 'o' ? a + tk.s : tk.k === 'c' ? tk.s + b2 : a + tk.s + b2;
    });
  const outText = rows
    .map((row) => restore(row.map((p) => (typeof p === 'string' ? p : finalJob[p.j])).join('')))
    .join('\n');
  return { text: outText, heads: heads.map((h) => [restore(h.orig), restore(finalJob[h.j])]) };
}

export const strHash = (s) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};
