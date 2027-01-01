import { fmtDate } from '../utils/format';

const OCTOGIT_LATEST_URL = 'https://github.com/akosdevhu/OctoGit/releases/latest';

export const OCTOGIT_DISCORD_URL = 'https://discord.gg/hHKrJB62Ah';

export const UPDATE_TEST = true;

export const UPDATE_TEST_OTA = {
  kind: 'ota',
  test: true,
  id: 'teszt0000-0000',
  tag: 'ota-teszt',
  version: '9.9.9',
  createdAt: new Date().toISOString(),
  changelogHu: '- Új Frissítés ablak a változásnaplóval\n- Felfelé húzással összezárható értesítés\n- Apróbb hibajavítások',
  changelogEn: '- New Update window with a changelog\n- Update notice can be collapsed with an upward swipe\n- Minor bug fixes',
};

const verParts = (t) => {
  const m = String(t || '').match(/\d+(?:\.\d+)*/);
  return m ? m[0].split('.').map(Number) : null;
};

export const verGt = (a, b) => {
  const x = verParts(a);
  const y = verParts(b);
  if (!x || !y) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const p = x[i] || 0;
    const q = y[i] || 0;
    if (p !== q) return p > q;
  }
  return false;
};

export function otaFromManifest(m) {
  if (!m) return null;
  const cfg = (m.extra && m.extra.expoClient) || {};
  const ex = cfg.extra || {};
  const id = String(m.id || '');
  return {
    kind: 'ota',
    id,
    tag: `ota-${id}`,
    version: cfg.version ? String(cfg.version) : '',
    createdAt: m.createdAt || '',
    changelogHu: ex.changelog || '',
    changelogEn: ex.changelogEn || '',
  };
}

// A változásnapló markdown: a sortörések megmaradnak, a bekezdéseket és listákat a megjelenítő rakja össze.
export const changelogText = (v) =>
  (Array.isArray(v) ? v.join('\n') : String(v || ''))
    .replace(/\r/g, '')
    .replace(/^(\s*)•\s+/gm, '$1- ')
    .trim();

export const updLabel = (u) => {
  if (!u) return '';
  if (u.kind !== 'ota') return u.tag || '';
  return u.version ? `v${u.version}` : fmtDate(u.createdAt) || String(u.id || '').slice(0, 8);
};

export async function fetchLatestOctogit() {
  try {
    const res = await fetch('https://api.github.com/repos/akosdevhu/OctoGit/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const d = await res.json();
    return d && d.tag_name ? { tag: d.tag_name, url: d.html_url || OCTOGIT_LATEST_URL } : null;
  } catch (e) {
    return null;
  }
}
