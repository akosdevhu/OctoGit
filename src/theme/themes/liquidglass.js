import { original } from './original';

// Liquid Glass: a navigációs sáv és a gombok üvegesek, a többi elem az Original formáit követi.
export const liquidglass = {
  ...original,
  id: 'liquidglass',
  colorsId: 'dark-glass', // saját kulcs, hogy témaváltáskor a stílusok újraépüljenek
  label: 'Liquid Glass',
  labelEn: 'Liquid Glass',
  desc: 'Áttetsző, folyékony üvegfelületek.',
  descEn: 'Translucent, fluid glass surfaces.',
  icon: 'water-outline',
  // Mélységeffekt csak az Original kitben van: itt minden elemnél ki van kapcsolva.
  look: { ...original.look, depthBtn: false, depthSwitch: false, depthSeg: false, depthNav: false, depthSheet: false, depthCard: false, depthHead: false },
};