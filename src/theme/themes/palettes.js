// Színpaletta: a kitek ebből dolgoznak (később kitenként eltérő paletta is lehet).
export const DARK = {
  bg: '#000000',
  card: '#101010',
  gray: '#262626',
  grayHi: '#363636',
  btn: '#3a3a3a',
  btnHi: '#575757',
  text: '#ececec',
  soft: '#c4c4c4',
  muted: '#8a8a8a',
  dim: '#5c5c5c',
  accent: '#4ade80',
  green: '#4ade80',
  blue: '#4da3ff',
  red: '#ff6b6b',
  purple: '#b388ff',
  orange: '#ffb74d',
  yellow: '#ffd54f',
  thumb: '#ececec',
  glassTint: 'rgba(18,18,18,0.18)',
  glassSolid: 'rgba(0,0,0,0.82)',
  statusBar: 'light-content',
  mdText: '#f0f6fc',
  mdMuted: '#9198a1',
  mdBorder: '#3d444d',
  mdCodeBg: '#151b23',
  hlC: '#9198a1',
  hlS: '#a5d6ff',
  hlN: '#79c0ff',
  hlK: '#ff7b72',
  hlF: '#d2a8ff',
};

// Material 3 (sötét, alap lila séma): tonális felületek, pasztell kiemelés.
// Ugyanazok a kulcsok, mint a DARK-ban, így minden képernyő változtatás nélkül működik vele.
export const M3_DARK = {
  bg: '#141218', // surface
  card: '#211F26', // surface container
  gray: '#2B2930', // surface container high
  grayHi: '#36343B', // surface container highest
  btn: '#4A4458', // secondary container
  btnHi: '#5D5570',
  text: '#E6E0E9', // on surface
  soft: '#CAC4D0', // on surface variant
  muted: '#938F99', // outline
  dim: '#6F6A75',
  accent: '#D0BCFF', // primary
  green: '#A8DAB5',
  blue: '#A8C7FA',
  red: '#F2B8B5', // error
  purple: '#D0BCFF',
  orange: '#FFB77C',
  yellow: '#F6E27F',
  thumb: '#E6E0E9',
  glassTint: 'rgba(20,18,24,0.18)',
  glassSolid: 'rgba(20,18,24,0.86)',
  statusBar: 'light-content',
  mdText: '#E6E0E9',
  mdMuted: '#938F99',
  mdBorder: '#49454F', // outline variant
  mdCodeBg: '#1D1B20', // surface container low
  hlC: '#938F99',
  hlS: '#A8DAB5',
  hlN: '#A8C7FA',
  hlK: '#F2B8B5',
  hlF: '#D0BCFF',
};

// ---- Material You: a telefon háttérképéből számolt séma -> a kit színpalettája ----
const toRgb = (h) => {
  const t = String(h || '').replace('#', '');
  if (t.length !== 6 || Number.isNaN(parseInt(t, 16))) return null;
  const n = parseInt(t, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
// mix(a, b, t): a-ból t arányban b felé
const mix = (a, b, t) => {
  const x = toRgb(a);
  const y = toRgb(b);
  if (!x || !y) return a;
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
const rgba = (h, a) => {
  const x = toRgb(h);
  return x ? `rgba(${x[0]},${x[1]},${x[2]},${a})` : h;
};

// Az M3 sötét sémából (surface, primary, secondaryContainer ...) ugyanazokat a kulcsokat adja, mint az M3_DARK.
// A tonális felületek a surface + primary tintből készülnek (mint az M3 felületi tónusok).
export function m3FromScheme(s) {
  if (!s || !toRgb(s.surface) || !toRgb(s.primary)) return null;
  const surf = s.surface;
  const p = s.primary;
  const tone = (t) => mix(surf, p, t);
  const secC = s.secondaryContainer || M3_DARK.btn;
  const onSecC = s.onSecondaryContainer || M3_DARK.text;
  const outline = s.outline || M3_DARK.muted;
  return {
    ...M3_DARK,
    bg: surf,
    card: tone(0.07),
    gray: tone(0.12),
    grayHi: tone(0.18),
    btn: secC,
    btnHi: mix(secC, onSecC, 0.12),
    text: s.onSurface || M3_DARK.text,
    soft: s.onSurfaceVariant || M3_DARK.soft,
    muted: outline,
    dim: mix(outline, surf, 0.3),
    accent: p,
    purple: p,
    red: s.error || M3_DARK.red,
    thumb: s.onSurface || M3_DARK.thumb,
    glassTint: rgba(surf, 0.18),
    glassSolid: rgba(surf, 0.86),
    mdText: s.onSurface || M3_DARK.mdText,
    mdMuted: outline,
    mdBorder: s.outlineVariant || M3_DARK.mdBorder,
    mdCodeBg: tone(0.05),
    hlC: outline,
    hlF: p,
  };
}