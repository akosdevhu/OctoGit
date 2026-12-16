import { PaperLib } from '../lib/optional';

// A Paper (Material 3) sötét témája az aktív kit palettájából: a komponensek (kapcsoló,
// keresősáv, chip, alsó sáv, hullám) így pontosan a kit színeit használják.
export function buildPaperTheme(C, scheme) {
  const S = scheme || {};
  const base = PaperLib.MD3DarkTheme;
  return {
    ...base,
    roundness: 3,
    colors: {
      ...base.colors,
      primary: C.accent,
      onPrimary: S.onPrimary || '#381E72',
      primaryContainer: S.primaryContainer || '#4F378B',
      onPrimaryContainer: S.onPrimaryContainer || '#EADDFF',
      secondary: S.secondary || '#CCC2DC',
      onSecondary: S.onSecondary || '#332D41',
      secondaryContainer: C.btn,
      onSecondaryContainer: S.onSecondaryContainer || '#E8DEF8',
      tertiary: S.tertiary || '#EFB8C8',
      onTertiary: S.onTertiary || '#492532',
      background: C.bg,
      onBackground: C.text,
      surface: C.bg,
      onSurface: C.text,
      surfaceVariant: S.surfaceVariant || '#49454F',
      onSurfaceVariant: C.soft,
      surfaceDisabled: 'rgba(230,224,233,0.12)',
      onSurfaceDisabled: 'rgba(230,224,233,0.38)',
      outline: C.muted,
      outlineVariant: C.mdBorder,
      error: C.red,
      onError: S.onError || '#601410',
      inverseSurface: C.text,
      inverseOnSurface: S.inverseOnSurface || '#322F35',
      inversePrimary: S.inversePrimary || '#6750A4',
      backdrop: 'rgba(0,0,0,0.5)',
      elevation: {
        level0: 'transparent',
        level1: '#1D1B20',
        level2: C.card,
        level3: C.gray,
        level4: '#2D2B33',
        level5: C.grayHi,
      },
    },
  };
}