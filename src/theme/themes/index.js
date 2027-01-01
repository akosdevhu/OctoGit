import { original } from './original';
import { minimal } from './minimal';
import { material3 } from './material3';
import { liquidglass } from './liquidglass';
import { M3_DARK, m3FromScheme } from './palettes';

export const THEMES = [original, minimal, material3, liquidglass];
export const DEFAULT_THEME_ID = 'original';

// Még nem elérhető kitek: csak megjelennek a Beállításokban, kiválasztani nem lehet őket.
export const COMING_SOON = [];

const DEPTH_KEYS = ['depthBtn', 'depthSwitch', 'depthSeg', 'depthNav', 'depthSheet', 'depthCard', 'depthHead'];

// A saját kit: { base, look, parts, name }. Az App állítja be (betöltéskor és mentéskor).
// parts: elemenként a forrás-kit ({ btn: 'material3', nav: 'original', ... }); ami hiányzik, az a kiindulópont (base) kitjéből jön.
const PART_IDS = ['colors', 'text', 'motion', 'btn', 'chip', 'nav', 'seg', 'switch', 'search', 'sheet', 'card', 'head', 'dialog'];
let CUSTOM_SRC = null;
let CUSTOM = null;
// A saját kit újraépítése a mentett adatból (a Material You paletta változásakor is ezt hívjuk).
export const buildKit = (src) => {
  const base = THEMES.find((t) => t.id === src.base) || original;
  const parts = {};
  PART_IDS.forEach((p) => {
    const k = src.parts && src.parts[p];
    parts[p] = THEMES.some((t) => t.id === k) ? k : base.id;
  });
  const pal = THEMES.find((t) => t.id === parts.colors) || base;
  // A stíluslapok a (palettaazonosító + melyik elem Material 3) kulcs szerint készülnek el, ezért ez a colorsId része.
  const sig = PART_IDS.map((p) => (parts[p] === 'material3' ? '3' : 'c')).join('');
  return {
    id: 'custom',
    label: src.name || 'Saját kit',
    labelEn: src.name || 'My kit',
    desc: 'Az általad összeállított kit.',
    descEn: 'The kit you put together.',
    icon: 'construct-outline',
    custom: true,
    base: base.id,
    parts,
    colorsId: pal.colorsId + '~' + sig,
    colors: pal.colors,
    // Paper (Material 3 komponensek) akkor kell, ha bármelyik elem Material 3.
    m3: PART_IDS.some((p) => parts[p] === 'material3'),
    scheme: parts.colors === 'material3' ? material3.scheme : null,
    look: { ...base.look, ...src.look },
  };
};
const rebuildCustom = () => {
  CUSTOM = CUSTOM_SRC && CUSTOM_SRC.look ? buildKit(CUSTOM_SRC) : null;
};
export const setCustomKit = (src) => {
  if (src === CUSTOM_SRC) return;
  CUSTOM_SRC = src;
  rebuildCustom();
};
export const getCustom = () => CUSTOM;
export const allKits = () => (CUSTOM ? [...THEMES, CUSTOM] : THEMES);
export const getThemeById = (id) => (id === 'custom' && CUSTOM ? CUSTOM : THEMES.find((t) => t.id === id) || original);

// Régi mentés (kitenkénti felülírások) átalakítása saját kitté.
export function customFromLegacy(themeId, ov) {
  if (!ov || typeof ov !== 'object' || !Object.keys(ov).length) return null;
  const base = THEMES.find((t) => t.id === themeId) || original;
  const look = { ...base.look };
  if (typeof ov.depth === 'boolean') DEPTH_KEYS.forEach((k) => (look[k] = ov.depth));
  Object.keys(ov).forEach((k) => {
    if (k !== 'depth' && k in look && typeof ov[k] === 'boolean') look[k] = ov[k];
  });
  return { base: base.id, look };
}

// Material You: a telefon háttérképéből jövő sötét séma beállítása (null = vissza az alap M3 lilára).
// A colorsId a főszínből készül, így a stíluslapok és az App újraépülnek, ha a háttérkép színe változik.
let DYN_KEY = null;
export const applyDynamicM3 = (scheme) => {
  const colors = scheme ? m3FromScheme(scheme) : null;
  const key = colors ? colors.accent + colors.bg : null;
  if (key === DYN_KEY) return;
  DYN_KEY = key;
  material3.scheme = colors ? scheme : null;
  material3.colors = colors || M3_DARK;
  material3.colorsId = colors ? 'm3-' + key : 'm3';
  rebuildCustom();
};