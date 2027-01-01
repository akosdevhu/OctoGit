// A saját kit szerkesztő adatai: kitnevek, elemcsoportok és az, hogy melyik kit mit csinál egy elemmel.

export const KIT_NAMES = {
  original: 'Original',
  minimal: 'Minimal',
  material3: 'Material 3',
  liquidglass: 'Liquid Glass',
};

const D = (hu, en) => [hu, en];

// depth / toggles: a kitből jövő jelzők; a felületen nem állíthatók, csak a forrás-kit választható.
export const GROUPS = [
  {
    key: 'base',
    label: ['Alapok', 'Basics'],
    parts: [
      { id: 'colors', name: D('Színek', 'Colors'), desc: D('Háttér, felületek és kiemelés.', 'Background, surfaces and accent.') },
      { id: 'text', name: D('Betűk', 'Typography'), desc: D('A címek és feliratok vastagsága.', 'Weight of titles and labels.') },
      { id: 'motion', name: D('Mozgás', 'Motion'), toggles: ['fluid', 'press'], desc: D('Hogyan mozdulnak az elemek. A minta magától lejátszódik.', 'How things move. The sample plays by itself.') },
    ],
  },
  {
    key: 'controls',
    label: ['Vezérlők', 'Controls'],
    parts: [
      { id: 'btn', name: D('Gombok', 'Buttons'), depth: true, desc: D('Alak és kitöltés.', 'Shape and fill.') },
      { id: 'chip', name: D('Chipek', 'Chips'), desc: D('Szűrő és címke chipek.', 'Filter and label chips.') },
      { id: 'seg', name: D('Váltók', 'Selectors'), depth: true, desc: D('A felső szegmentált váltók.', 'The top segmented selectors.') },
      { id: 'switch', name: D('Kapcsolók', 'Switches'), depth: true, desc: D('A be/ki kapcsolók.', 'The on/off switches.') },
      { id: 'search', name: D('Keresősáv', 'Search bar'), desc: D('A keresőmező alakja.', 'Shape of the search field.') },
    ],
  },
  {
    key: 'nav',
    label: ['Navigáció', 'Navigation'],
    parts: [
      { id: 'head', name: D('Fejléc', 'Header'), depth: true, desc: D('A felső sáv.', 'The top bar.') },
      { id: 'nav', name: D('Alsó menüsáv', 'Bottom bar'), depth: true, desc: D('A lapok közötti váltás sávja.', 'The bar that switches between tabs.') },
    ],
  },
  {
    key: 'surfaces',
    label: ['Felületek', 'Surfaces'],
    parts: [
      { id: 'card', name: D('Kártyák', 'Cards'), depth: true, desc: D('Kártyák, listák és csoportok.', 'Cards, lists and groups.') },
      { id: 'sheet', name: D('Felugró lapok', 'Sheets'), depth: true, desc: D('Az alulról felcsúszó lapok.', 'Sheets sliding up from the bottom.') },
      { id: 'dialog', name: D('Ablakok és menük', 'Dialogs & menus'), desc: D('Értesítő ablakok és felugró menük.', 'Alert dialogs and popup menus.') },
    ],
  },
];

export const PARTS = GROUPS.reduce((all, g) => all.concat(g.parts), []);

const same = (hu, en) => ({ original: D(hu, en), minimal: D(hu, en) });

const DESC = {
  colors: {
    ...same('Fekete háttér, szürke felületek, zöld kiemelés.', 'Black background, gray surfaces, green accent.'),
    material3: D('Tonális felületek, pasztell kiemelés. Androidon követi a háttérképed színét.', 'Tonal surfaces, pastel accent. On Android it follows your wallpaper color.'),
    liquidglass: D('Ugyanaz a paletta, mint az Originalé.', 'Same palette as Original.'),
  },
  text: {
    ...same('Vastag betűk.', 'Bold fonts.'),
    material3: D('Finomabb betűk.', 'Lighter fonts.'),
    liquidglass: D('Vastag betűk, mint az Originalnál.', 'Bold fonts, like Original.'),
  },
  motion: {
    original: D('Rugózó mozgás, a gombok nyomásra összemennek.', 'Bouncy motion, buttons shrink on press.'),
    minimal: D('Nincs rugózás, nyomásra csak halványodás.', 'No bounce, only a fade on press.'),
    material3: D('Rugózás nélküli, lágyan lassuló mozgás.', 'Smooth easing without bounce.'),
    liquidglass: D('Rugózó mozgás, mint az Originalnál.', 'Bouncy motion, like Original.'),
  },
  btn: {
    original: D('Árnyék és üvegfény, 12 dp kerekítés.', 'Shadow and glass sheen, 12 dp rounding.'),
    minimal: D('Lapos, 12 dp kerekítés.', 'Flat, 12 dp rounding.'),
    material3: D('Lapos, teljesen lekerekített.', 'Flat, fully rounded.'),
    liquidglass: D('Áttetsző üveg fényperemmel; a szűrők kapszulába kerülnek.', 'Translucent glass with a lit rim; filters sit in a capsule.'),
  },
  chip: {
    ...same('Klasszikus chipek, 12 dp kerekítés.', 'Classic chips, 12 dp rounding.'),
    material3: D('Material chipek pipával, 8 dp kerekítés.', 'Material chips with a checkmark, 8 dp rounding.'),
    liquidglass: D('Klasszikus chipek. Az üvegkapszulát a Gombok beállítása adja.', 'Classic chips. The glass capsule comes from the Buttons choice.'),
  },
  seg: {
    original: D('Domború kijelölő árnyékkal.', 'Raised selection with a shadow.'),
    minimal: D('Lapos váltó.', 'Flat selector.'),
    material3: D('Körvonalas, tonális kijelöléssel.', 'Outlined, with a tonal selection.'),
    liquidglass: D('Üveg tálca és üveg kijelölő.', 'Glass tray and glass selection.'),
  },
  switch: {
    original: D('Árnyék és üvegfény.', 'Shadow and glass sheen.'),
    minimal: D('Lapos kapcsoló.', 'Flat switch.'),
    material3: D('Lapos kapcsoló.', 'Flat switch.'),
    liquidglass: D('Fényperemes kapcsológomb.', 'Thumb with a lit rim.'),
  },
  search: {
    ...same('Keretes mező.', 'Bordered field.'),
    material3: D('Magas, teljesen lekerekített mező.', 'Tall, fully rounded field.'),
    liquidglass: D('Áttetsző mező fényperemmel.', 'Translucent field with a lit rim.'),
  },
  head: {
    original: D('Tömör fejléc.', 'Solid header.'),
    minimal: D('Lapos fejléc.', 'Flat header.'),
    material3: D('Lapos fejléc.', 'Flat header.'),
    liquidglass: D('Lebegő üvegkapszulák.', 'Floating glass capsules.'),
  },
  nav: {
    original: D('Lebegő kapszula árnyékkal.', 'Floating capsule with a shadow.'),
    minimal: D('Lapos kapszula.', 'Flat capsule.'),
    material3: D('Teljes szélességű Material sáv.', 'Full-width Material bar.'),
    liquidglass: D('Üvegkapszula. Az élő elmosás Android 13-tól működik.', 'Glass capsule. Live blur needs Android 13+.'),
  },
  card: {
    original: D('Árnyékos, 16 dp kerekítés.', 'Shadowed, 16 dp rounding.'),
    minimal: D('Lapos, 16 dp kerekítés.', 'Flat, 16 dp rounding.'),
    material3: D('Lapos, tonális, 12 dp kerekítés.', 'Flat, tonal, 12 dp rounding.'),
    liquidglass: D('Lapos, fényperemmel.', 'Flat, with a lit rim.'),
  },
  sheet: {
    original: D('Árnyékos lap, 24 dp kerekítés.', 'Shadowed sheet, 24 dp rounding.'),
    minimal: D('Lapos lap, 24 dp kerekítés.', 'Flat sheet, 24 dp rounding.'),
    material3: D('Lapos lap, 28 dp kerekítés.', 'Flat sheet, 28 dp rounding.'),
    liquidglass: D('Üveglap. Az élő elmosás Android 13-tól működik.', 'Glass sheet. Live blur needs Android 13+.'),
  },
  dialog: {
    ...same('Keretes ablak, 22 dp kerekítés.', 'Bordered dialog, 22 dp rounding.'),
    material3: D('Keret nélküli, 28 dp kerekítés.', 'Borderless, 28 dp rounding.'),
    liquidglass: D('Üvegablak fényperemmel.', 'Glass dialog with a lit rim.'),
  },
};

export const kitDesc = (partId, kitId) => DESC[partId][kitId] || DESC[partId].original;
