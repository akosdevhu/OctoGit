import React from 'react';
import { StyleSheet } from 'react-native';
import { DEFAULT_THEME_ID, getThemeById } from './themes';

// Az aktív kit modulszintű (mint a CUR_LANG). A színek akkor töltik újra az appot,
// ha a kit más színpalettát használ; a design elemek élőben változnak.
let ACTIVE = getThemeById(DEFAULT_THEME_ID);

// Egy részfa más kittel is kirajzolható (a saját kit szerkesztő előnézetei): a provider értéke csak a
// részfa rajzolása alatt él, ezért a lenti függvények (C, SH, partKit, themedStyles) ott azt látják,
// mindenhol máshol az aktív kitet. A _currentValue a React context aktuális értéke.
export const KitScope = React.createContext(null);
const cur = () => KitScope._currentValue || KitScope._currentValue2 || ACTIVE;

export const getTheme = () => cur();

// Elemek (részek) a saját kit készítőben. Minden elemnek külön lehet a forrás-kitje (original / minimal / material3).
// A klasszikus kitek (original, minimal) ugyanazt a "klasszikus" formanyelvet használják, a Material 3 sajátot.
export const PART_IDS = ['colors', 'text', 'motion', 'btn', 'chip', 'nav', 'seg', 'switch', 'search', 'sheet', 'card', 'head', 'dialog'];

// Melyik kitből származik az adott elem az aktív kitben: a saját kitnél elemenként külön, egyébként az aktív kit maga.
const kitOf = (part) => {
  if (cur().custom) return (cur().parts && cur().parts[part]) || cur().base;
  return cur().id;
};
export const partKit = kitOf;

// Formák (kerekítések): a klasszikus kitek értékei a régi, fix számok. A Material 3 kit
// a saját `shape` tábláját adja (theme.shape).
const CLASSIC_SHAPE = { btn: 12, chip: 12, card: 16, feed: 18, group: 14, field: 14, sheet: 24, menu: 16, scrim: 0.7 };
// Melyik forma melyik elemhez tartozik (így a kártya kerekítése a kártya forrás-kitjéből jön, a gombé a gombéból ...).
const SHAPE_PART = { btn: 'btn', chip: 'chip', card: 'card', feed: 'card', group: 'card', field: 'search', sheet: 'sheet', scrim: 'sheet', menu: 'dialog' };
// A klasszikus (eredeti) gomb-kerekítés: olyan elemeknél, amik Material 3-ban is az eredeti formát tartják (kapcsoló, issue sablonok).
export const CLASSIC_SQ = CLASSIC_SHAPE.btn;
const shapeTable = (kitId) => {
  const k = kitId === 'material3' ? getThemeById('material3') : null;
  return k && k.shape ? k.shape : CLASSIC_SHAPE;
};
const shapeOf = (key) => {
  const t = shapeTable(kitOf(SHAPE_PART[key] || 'card'));
  return t[key] != null ? t[key] : CLASSIC_SHAPE[key];
};

// SQ: a gombok alap kerekítése. Élő érték: setActiveTheme frissíti (a stíluslapok
// témánként egyszer, az aktív téma mellett készülnek el, ezért mindig a jó értéket olvassák).
export let SQ = CLASSIC_SHAPE.btn;
export const setActiveTheme = (id) => {
  ACTIVE = getThemeById(id);
  SQ = shapeOf('btn');
};

// SH.card, SH.sheet, SH.chip ... az aktív kit formái (elemenként a forrás-kit szerint).
export const SH = new Proxy(
  {},
  {
    get: (_t, key) => shapeOf(key),
  }
);

// Material 3-e az adott elem (part nélkül: az aktív kit alapból). A színpalettával együtt a kit forma- és mozgásnyelve is más.
export const isM3 = (part) => (part ? kitOf(part) === 'material3' : !!cur().m3);

// Betűvastagság: a Material 3 a 400/500/600-as súlyokat használja, a klasszikus kitek a vastagabbat.
const M3_WEIGHT = { '500': '500', '600': '500', '700': '500', '800': '600', '900': '600' };
export const W = (w) => (kitOf('text') === 'material3' ? M3_WEIGHT[w] || w : w);

// A mélységhatás elemenként külön kapcsolható (gomb, kapcsoló, váltó, alsó sáv, lap, kártya, fejléc).
export const DEPTH_PARTS = ['btn', 'switch', 'seg', 'nav', 'sheet', 'card', 'head'];
export const depthKey = (part) => 'depth' + part.charAt(0).toUpperCase() + part.slice(1);
// Az aktív kit design elemei: { depthBtn, ..., fluid, press }
export const getLook = () => cur().look;

// C.bg, C.text, C.accent ... mindig az aktuális téma színét adja vissza.
export const C = new Proxy(
  {},
  {
    get: (_t, key) => cur().colors[key],
    has: (_t, key) => key in cur().colors,
    ownKeys: () => Object.keys(cur().colors),
    getOwnPropertyDescriptor: (_t, key) => (key in cur().colors ? { enumerable: true, configurable: true, value: cur().colors[key] } : undefined),
  }
);

export const ThemeContext = React.createContext({ id: DEFAULT_THEME_ID, theme: ACTIVE, custom: null, select: () => {}, saveCustom: () => {} });
export const useTheme = () => React.useContext(ThemeContext);

// Az aktív kit design elemei: élőben változik, újratöltés nélkül.
export const LookContext = React.createContext({
  depthBtn: true,
  depthSwitch: true,
  depthSeg: true,
  depthNav: true,
  depthSheet: true,
  depthCard: true,
  depthHead: true,
  fluid: true,
  press: true,
});
export const useLook = () => React.useContext(LookContext);
// useDepth('btn') -> be van-e kapcsolva a mélységhatás ennél az elemnél
export const useDepth = (part) => !!React.useContext(LookContext)[depthKey(part)];

// StyleSheet.create helyett: a stílusok témánként egyszer készülnek el, és
// minden olvasáskor az aktuális téma lapját adják vissza.
//
// Material 3 kitnél (a kit maga, nem a saját kit) nincs szegély: a vékony (< 4) keretvonalak kikerülnek a stílusokból.
// A vastag (>= 4) sávok (pl. elválasztó térköz) megmaradnak. A kijelölést jelző keret ("...On" stílus, csak borderColor)
// helyette áttetsző színes háttér lesz. A { keepBorders: true } beállítás kihagyja a lapot (pl. markdown, játék, pipa-jel).
export const noBorders = () => !!cur().m3 && !cur().custom;

const BORDER_W = ['borderWidth', 'borderTopWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderRightWidth', 'borderStartWidth', 'borderEndWidth'];

function stripBorders(styles) {
  const out = {};
  Object.keys(styles).forEach((key) => {
    const s = styles[key];
    if (!s || typeof s !== 'object' || Array.isArray(s)) {
      out[key] = s;
      return;
    }
    const n = { ...s };
    const sel = /On$/.test(key) && n.borderColor && n.backgroundColor === undefined && /^#[0-9a-fA-F]{6}$/.test(String(n.borderColor));
    BORDER_W.forEach((w) => {
      if (typeof n[w] === 'number' && n[w] < 4) n[w] = 0;
    });
    if (sel) {
      n.backgroundColor = alpha(n.borderColor, 0.18);
      delete n.borderColor;
    }
    out[key] = n;
  });
  return out;
}

// Liquid Glass: minden lekerekített felület (kártya, lap, menü, kereső, chip) hajszálvékony üvegperemet kap.
// Csak a stílus módosul: nincs plusz nézet, gradiens vagy élő üveg, ezért nem lassít.
const isGlass = () => kitOf('card') === 'liquidglass';

function glassify(styles) {
  const c = cur().colors;
  const surfaces = [c.card, c.btn, c.btnHi, c.gray];
  const out = {};
  Object.keys(styles).forEach((key) => {
    const s = styles[key];
    const round =
      s && typeof s === 'object' && !Array.isArray(s) &&
      Object.keys(s).some((k) => /^border\w*Radius$/.test(k) && s[k] > 0);
    if (!round || !surfaces.includes(s.backgroundColor)) {
      out[key] = s;
      return;
    }
    out[key] = {
      ...s,
      borderWidth: s.borderWidth || StyleSheet.hairlineWidth,
      borderColor: 'rgba(255,255,255,0.07)',
      borderTopColor: 'rgba(255,255,255,0.16)',
      shadowOpacity: 0,
      elevation: 0,
    };
  });
  return out;
}

export function themedStyles(factory, opts) {
  const perTheme = {};
  const keep = !!(opts && opts.keepBorders);
  const sheet = () => {
    const strip = !keep && noBorders();
    const glass = !keep && isGlass();
    const id = (cur().colorsId || cur().id) + (strip ? '|nb' : '') + (glass ? '|lg' : '');
    if (perTheme[id]) return perTheme[id];
    // Az SQ élő érték: a stíluslap a rajzolt kit gombkerekítésével készüljön.
    const before = SQ;
    SQ = shapeOf('btn');
    let styles = factory();
    SQ = before;
    if (strip) styles = stripBorders(styles);
    if (glass) styles = glassify(styles);
    return (perTheme[id] = StyleSheet.create(styles));
  };
  return new Proxy(
    {},
    {
      get: (_t, key) => sheet()[key],
      has: (_t, key) => key in sheet(),
      ownKeys: () => Reflect.ownKeys(sheet()),
      getOwnPropertyDescriptor: (_t, key) => (key in sheet() ? { enumerable: true, configurable: true, value: sheet()[key] } : undefined),
    }
  );
}

// alpha('#4ade80', 0.2) -> 'rgba(74,222,128,0.2)'
export const alpha = (hex, a) => {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// Olvasható "on-color" egy kitöltő színhez (M3: onPrimary, onError ...): világos háttérre sötét, sötétre világos szöveg.
export const onColor = (bg) => {
  const h = String(bg || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const n = parseInt(full, 16);
  if (full.length !== 6 || Number.isNaN(n)) return '#ffffff';
  const lin = (x) => {
    const v = x / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.35 ? '#1D1B20' : '#ffffff';
};