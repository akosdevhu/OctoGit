const AL_C = '\u0001C';

const AL_O = '\u0001O';

const AL_E = '\u0001E';

function htmlTableToMd(tbl) {
  const cellText = (s) =>
    s
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<li\b[^>]*>/gi, '• ')
      .replace(/<(?!img\b|https?:)[^>\n]*>/gi, ' ')
      .replace(/(^|\n)\s*#{1,6}\s+/g, ' ')
      .replace(/\s*\n\s*/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  const alignOf = (attrs) => {
    const a = attrs.match(/align\s*=\s*["']?(left|center|right)/i) || attrs.match(/text-align\s*:\s*(left|center|right)/i);
    return a ? a[1].toLowerCase() : '';
  };
  const rows = [];
  const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let tm;
  while ((tm = trRe.exec(tbl))) {
    const cells = [];
    const tdRe = /<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
    let cm;
    let allTh = true;
    while ((cm = tdRe.exec(tm[1]))) {
      if (cm[1].toLowerCase() !== 'th') allTh = false;
      const span = Math.max(1, Math.min(12, parseInt((cm[2].match(/colspan\s*=\s*["']?(\d+)/i) || [])[1], 10) || 1));
      cells.push({ t: cellText(cm[3]), a: alignOf(cm[2]) });
      for (let s = 1; s < span; s++) cells.push({ t: '', a: '' });
    }
    if (cells.length) rows.push({ th: allTh, cells });
  }
  if (!rows.length) return '';
  const cols = Math.max(...rows.map((r) => r.cells.length));
  const hasHead = rows[0].th;
  const line = (cells) => `| ${Array.from({ length: cols }, (_, i) => (cells[i] ? cells[i].t : '')).join(' | ')} |`;
  const aligns = Array.from({ length: cols }, (_, i) => {
    const a = rows[0].cells[i] ? rows[0].cells[i].a : '';
    return a === 'center' ? ':---:' : a === 'right' ? '---:' : '---';
  });
  const out = [hasHead ? line(rows[0].cells) : line([]), `| ${aligns.join(' | ')} |`];
  rows.slice(hasHead ? 1 : 0).forEach((r) => out.push(line(r.cells)));
  return `\n\n${out.join('\n')}\n\n`;
}

export function htmlToMd(t) {
  const centered = (a) => /align\s*=\s*["']?center/i.test(a) || /text-align\s*:\s*center/i.test(a);
  return t
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<img\b[^>]*>/gi, (m) => m.replace(/\s*\n\s*/g, ' '))
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (all, attrs, inner) => {
      const h = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const body = inner.replace(/\s*\n\s*/g, ' ').trim();
      if (!h) return body;
      return body ? `[${body}](${h[1] || h[2] || ''})` : '';
    })
    .replace(/<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi, (a, n, attrs, inner) => {
      const line = `${'#'.repeat(+n)} ${inner.replace(/\s*\n\s*/g, ' ').trim()}`;
      return centered(attrs) ? `\n${AL_C}\n${line}\n${AL_E}\n` : `\n${line}\n`;
    })
    .replace(/<center\b[^>]*>/gi, `\n${AL_C}\n`)
    .replace(/<\/center>/gi, `\n${AL_E}\n`)
    .replace(/<(p|div)\b([^>]*)>/gi, (a, tag, attrs) => `\n${centered(attrs) ? AL_C : AL_O}\n`)
    .replace(/<\/(p|div)>/gi, `\n${AL_E}\n`)
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<(code|kbd)\b[^>]*>([\s\S]*?)<\/\1>/gi, '`$2`')
    .replace(/<table\b[\s\S]*?<\/table>/gi, htmlTableToMd)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/li>/gi, '')
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<br\s*\/?>/gi, '  \n')
    .replace(/<\/tr>/gi, '\n\n')
    .replace(/<\/(td|th)>/gi, ' ')
    .replace(/<(?!img\b|https?:)[^>\n]*>/gi, '');
}

export function mapOutsideFences(text, fn) {
  const out = [];
  let buf = [];
  let fence = null;
  const flush = () => {
    if (buf.length) {
      out.push(fn(buf.join('\n')));
      buf = [];
    }
  };
  text.split('\n').forEach((ln) => {
    const m = ln.match(/^\s*(```+|~~~+)/);
    if (fence) {
      out.push(ln);
      if (m && m[1][0] === fence[0] && m[1].length >= fence.length) fence = null;
    } else if (m) {
      flush();
      fence = m[1];
      out.push(ln);
    } else buf.push(ln);
  });
  flush();
  return out.join('\n');
}

export function splitDetails(t) {
  const out = [];
  let last = 0;
  const re = /<details\b[^>]*>([\s\S]*?)<\/details>/gi;
  let m;
  while ((m = re.exec(t))) {
    if (m.index > last) out.push({ md: t.slice(last, m.index) });
    const inner = m[1];
    const sm = inner.match(/<summary\b[^>]*>([\s\S]*?)<\/summary>/i);
    out.push({
      summary: sm ? sm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '',
      body: sm ? inner.replace(sm[0], '') : inner,
    });
    last = m.index + m[0].length;
  }
  if (last < t.length) out.push({ md: t.slice(last) });
  return out;
}
