import { M3_DARK } from './palettes';

// Material 3: saját színpaletta, formák (teljesen lekerekített gombok, 8 dp-s chipek,
// 12 dp-s kártyák, 28 dp-s lapok), tonális lapos felületek, állapotréteg (state layer)
// nyomáskor és rugózás nélküli "emphasized" mozgás. Az alsó sáv Material navigációs sáv.
export const material3 = {
  id: 'material3',
  label: 'Material 3',
  labelEn: 'Material 3',
  desc: 'Tonális felületek, M3 formák és mozgás.',
  descEn: 'Tonal surfaces, M3 shapes and motion.',
  icon: 'color-palette-outline',
  colorsId: 'm3',
  colors: M3_DARK,
  m3: true,
  scheme: null, // Material You séma (ha van), a Paper témához
  shape: { btn: 20, chip: 8, card: 12, feed: 12, group: 16, field: 28, sheet: 28, menu: 12, scrim: 0.5 },
  look: { depthBtn: false, depthSwitch: false, depthSeg: false, depthNav: false, depthSheet: false, depthCard: false, depthHead: false, fluid: false, press: true },
};