const INLINE_RULES = [
  { k: 'esc', re: /\\([!-\/:-@\[-`{-~])/ },
  { k: 'limg', re: /\[!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'img', re: /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'link', re: /\[((?:[^\[\]]|\[[^\]]*\])+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/ },
  { k: 'html', re: /<img\b[^>]*>/i },
  { k: 'code', re: /`([^`]+)`/ },
  { k: 'bi', re: /\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*|(?<![A-Za-z0-9_])___(?=\S)(.+?)(?<=\S)___(?![A-Za-z0-9_])/ },
  { k: 'bold', re: /\*\*(?=\S)(.+?)(?<=\S)\*\*|(?<![A-Za-z0-9_])__(?=\S)(.+?)(?<=\S)__(?![A-Za-z0-9_])/ },
  { k: 'strike', re: /~~(.+?)~~/ },
  { k: 'ital', re: /\*([^*\s](?:[^*]*?[^*\s])?)\*|(?<![A-Za-z0-9_])_([^_\s](?:[^_]*?[^_\s])?)_(?![A-Za-z0-9_])/ },
  { k: 'auto', re: /<(https?:\/\/[^>\s]+)>/ },
  { k: 'at', re: /(?<![\w@.\/])@([A-Za-z0-9][A-Za-z0-9-]{0,38})(?![\w\/-])/ },
  { k: 'emoji', re: /:([a-z0-9_+-]+):/ },
  { k: 'url', re: /https?:\/\/[^\s<>()\[\]]+/ },
];

const EMOJI = {
  tada: '🎉', rocket: '🚀', sparkles: '✨', fire: '🔥', bug: '🐛', warning: '⚠️', white_check_mark: '✅',
  x: '❌', heavy_check_mark: '✔️', star: '⭐', star2: '🌟', zap: '⚡', memo: '📝', book: '📖', books: '📚',
  package: '📦', lock: '🔒', key: '🔑', wrench: '🔧', hammer: '🔨', gear: '⚙️', art: '🎨', bulb: '💡',
  point_right: '👉', '+1': '👍', '-1': '👎', thumbsup: '👍', thumbsdown: '👎', heart: '❤️', eyes: '👀',
  link: '🔗', computer: '💻', iphone: '📱', smile: '😄', wave: '👋', pray: '🙏', construction: '🚧',
  hourglass: '⏳', information_source: 'ℹ️', question: '❓', mag: '🔍', bar_chart: '📊',
  globe_with_meridians: '🌐', hungary: '🇭🇺', checkered_flag: '🏁', penguin: '🐧', apple: '🍎',
  robot: '🤖', cloud: '☁️', house: '🏠', bell: '🔔', calendar: '📅', trophy: '🏆', coffee: '☕',
};

export function parseInline(s, st, out) {
  let rest = s;
  while (rest) {
    let best = null;
    for (const r of INLINE_RULES) {
      const m = r.re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { r, m };
    }
    if (!best) {
      out.push({ ...st, text: rest });
      break;
    }
    const { r, m } = best;
    if (m.index > 0) out.push({ ...st, text: rest.slice(0, m.index) });
    let len = m[0].length;
    switch (r.k) {
      case 'limg':
        out.push({ img: true, alt: m[1], src: m[2], href: m[3] });
        break;
      case 'img':
        out.push({ img: true, alt: m[1], src: m[2], href: st.href });
        break;
      case 'link':
        parseInline(m[1], { ...st, href: m[2] }, out);
        break;
      case 'html': {
        const attr = (n) => {
          const a = m[0].match(new RegExp(n + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
          return a ? a[1] || a[2] || a[3] || '' : '';
        };
        const w = parseInt(attr('width'), 10);
        if (attr('src')) out.push({ img: true, alt: attr('alt'), src: attr('src'), width: w > 0 ? w : null, href: st.href });
        break;
      }
      case 'code':
        out.push({ ...st, text: m[1], code: true });
        break;
      case 'esc':
        out.push({ ...st, text: m[1] });
        break;
      case 'bi':
        parseInline(m[1] || m[2], { ...st, bold: true, ital: true }, out);
        break;
      case 'bold':
        parseInline(m[1] || m[2], { ...st, bold: true }, out);
        break;
      case 'strike':
        parseInline(m[1], { ...st, strike: true }, out);
        break;
      case 'ital':
        parseInline(m[1] || m[2], { ...st, ital: true }, out);
        break;
      case 'auto':
        out.push({ ...st, text: m[1], href: m[1] });
        break;
      case 'at':
        out.push({ ...st, text: m[0], href: `https://github.com/${m[1]}` });
        break;
      case 'emoji':
        out.push({ ...st, text: EMOJI[m[1]] || m[0] });
        break;
      case 'url': {
        const u = m[0].replace(/[.,;:!?'"]+$/, '');
        len = u.length;
        out.push({ ...st, text: u, href: st.href || u });
        break;
      }
      default:
        break;
    }
    rest = rest.slice(m.index + len);
  }
  return out;
}
