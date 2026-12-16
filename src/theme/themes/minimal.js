import { DARK } from './palettes';

// OctoGit Minimal: ugyanazok a színek, de laposan és gyorsan: nincs mélységhatás,
// nincs üvegfény, nincs rugózás, és csak a legszükségesebb animáció fut.
export const minimal = {
  id: 'minimal',
  label: 'OctoGit Minimal',
  labelEn: 'OctoGit Minimal',
  desc: 'Lapos és gyors, minimális animációval.',
  descEn: 'Flat and fast, with minimal animation.',
  icon: 'square-outline',
  colorsId: 'dark',
  colors: DARK,
  look: { depthBtn: false, depthSwitch: false, depthSeg: false, depthNav: false, depthSheet: false, depthCard: false, depthHead: false, fluid: false, press: false },
};