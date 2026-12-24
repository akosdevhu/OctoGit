import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { LiquidShine, outsetOf, PANEL_GLASS, GlassSourceContext } from './LiquidShine';
import { useGlassStage } from './GlassLayer';
import { borderInset } from './GlassSheen';
import { useWallpaper } from '../../storage/wallpaper';
import { C } from '../../theme/colors';
import { partKit } from '../../theme/theme';
import { Btn } from '../ui/Btn';

// A kártyák üvege: valódi Liquid Glass (lencsehatással), alatta semleges sötétítéssel.
export const DIM = 'rgba(0,0,0,0.4)'; // a kártya alatti sötétítés: nagyobb utolsó szám = sötétebb
export const CARD_LOOK = {
  tintColor: DIM,
  // Ha az üveg épp nem látja a hátteret, a könyvtár alapból majdnem fekete kitöltést rajzol; helyette csak sötétítés.
  fallbackColor: DIM,
  blurRadius: 6,
  uniforms: { saturation: 1 },
};

// Liquid Glass témában minden kártya megkapja a fénylő peremet (háttérképpel és nélküle is).
// Az élő üveg csak háttérkép mellett jön hozzá. Más témában pontosan az "as" elem.
// Az üveg csak a háttérképet mintavételezi (a GlassStage "-wall" forrását), a többi kártyát nem.
// A széles kártyákon a hosszú élek miatt ugyanaz a perem erősebbnek hat, mint a kis gombokon, ezért halványabb.
const WIDE_RIM_K = 0.6;

// rimInside: az overflow: 'hidden' kártyák levágják a kereten futó fényperemet, ezért ott a kereten belül,
// a tartalom fölé rajzoljuk.
export function GlassCard({ as: Tag = View, style, children, rimInside, ...rest }) {
  // Gombként használt kártya: a gomb ne tegyen rá még egy üvegréteget.
  if (Tag === Btn) rest.noGlass = true;
  const hasWallpaper = !!useWallpaper().uri;
  const stage = useGlassStage();
  const source = React.useContext(GlassSourceContext);
  // A képernyőnél magasabb dobozokra (hosszú README, fájllista) a telefon nem tud élő üveget rajzolni.
  const [tall, setTall] = React.useState(false);
  const onSize = (e) => setTall(e.nativeEvent.layout.height > Dimensions.get('window').height);
  const shine = partKit('card') === 'liquidglass';
  const live = shine && PANEL_GLASS && hasWallpaper && !!stage;
  if (!shine) {
    return (
      <Tag {...rest} style={style}>
        {children}
      </Tag>
    );
  }
  const flat = StyleSheet.flatten(style) || {};
  const r = flat.borderRadius || 0;
  const Glass = GlassLib.AndroidGlassView;
  const plainBorder = !flat.borderColor || flat.borderColor === C.gray || String(flat.borderColor).startsWith('rgba(255,255,255');
  const clear = {
    // A jelentést hordozó egyedi színek (pl. fontos értesítés) megmaradnak.
    // Élő üvegnél a kártya saját színe eltűnik, háttérkép nélkül megmarad.
    ...(live && flat.backgroundColor === C.card ? { backgroundColor: 'transparent' } : null),
    ...(plainBorder
      ? { borderColor: 'transparent', borderTopColor: 'transparent' }
      : null),
    elevation: 0,
    shadowOpacity: 0,
  };
  return (
    <Tag {...rest} style={[style, clear]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, plainBorder && outsetOf(borderInset(flat))]} onLayout={onSize}>
        {live && (
          <View collapsable={false} style={StyleSheet.absoluteFill}>
            {tall ? (
              <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: DIM }]} />
            ) : (
              <Glass pointerEvents="none" backdropSource={`${source}-wall`} theme="dark" {...CARD_LOOK} cornerRadius={r} style={StyleSheet.absoluteFill} />
            )}
          </View>
        )}
        {!rimInside && <LiquidShine r={r} />}
      </View>
      {children}
      {rimInside && <LiquidShine r={Math.max(0, r - (flat.borderWidth || 0))} k={WIDE_RIM_K} />}
    </Tag>
  );
}
