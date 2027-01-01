import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { LiquidShine, outsetOf, PANEL_GLASS, GlassSourceContext, FlatRimContext, FlatRim } from './LiquidShine';
import { useGlassStage } from './GlassLayer';
import { borderInset } from './GlassSheen';
import { useWallpaper } from '../../storage/wallpaper';
import { C } from '../../theme/colors';
import { partKit } from '../../theme/theme';
import { Btn } from '../ui/Btn';
import { CARD_LOOK, DIM } from './cardLook';

import { useGlassOff, AMOLED } from '../../storage/glassOff';

// Liquid Glass témában minden kártya megkapja a fénylő peremet (háttérképpel és nélküle is).
// Az élő üveg csak háttérkép mellett jön hozzá. Más témában pontosan az "as" elem.
// Az üveg csak a háttérképet mintavételezi (a GlassStage "-wall" forrását), a többi kártyát nem.
// A széles kártyákon a hosszú élek miatt ugyanaz a perem erősebbnek hat, mint a kis gombokon, ezért halványabb.
const WIDE_RIM_K = 0.6;

// noShine: a kártya nem kap fényperemet (a nagy dobozok: leírás, README, fájlok, kiadások).
// rimInside: az overflow: 'hidden' kártyák levágják a kereten futó fényperemet, ezért ott a kereten belül,
// a tartalom fölé rajzoljuk.
export function GlassCard({ as: Tag = View, style, children, rimInside, noShine, ...rest }) {
  // Gombként használt kártya: a gomb ne tegyen rá még egy üvegréteget.
  if (Tag === Btn) rest.noGlass = true;
  const hasWallpaper = !!useWallpaper().uri;
  const stage = useGlassStage();
  const source = React.useContext(GlassSourceContext);
  // A képernyőnél magasabb dobozokra (hosszú README, fájllista) a telefon nem tud élő üveget rajzolni.
  const [tall, setTall] = React.useState(false);
  const flatRim = React.useContext(FlatRimContext);
  const onSize = (e) => setTall(e.nativeEvent.layout.height > Dimensions.get('window').height);
  const shine = partKit('card') === 'liquidglass';
  const off = useGlassOff();
  const live = !off && shine && PANEL_GLASS && hasWallpaper && !!stage;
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
    // Saját színes keretnél (pl. kék kiemelés) a felső él is ezt a színt kapja: az üvegstílus külön
    // `borderTopColor`-t ad, ami erősebb a `borderColor`-nál, és emiatt a keret fent megszakadt.
    ...(plainBorder
      ? { borderColor: 'transparent', borderTopColor: 'transparent' }
      : { borderTopColor: flat.borderColor }),
    elevation: 0,
    shadowOpacity: 0,
  };
  // Kikapcsolt üveghatásnál fekete; a jelentést hordozó egyedi színek itt is megmaradnak.
  if (off && (!flat.backgroundColor || [C.card, C.gray, C.bg].includes(flat.backgroundColor))) clear.backgroundColor = AMOLED;
  // Az overflow: 'hidden' kártyák (menü- és beállításcsoportok) levágnák a kereten futó fényperemet:
  // ott a tartalom fölé, a kártyán belülre kerül. Az átlátszó keret elhagyásával pontosan a kártya szélére.
  const inside = rimInside || flat.overflow === 'hidden';
  if (inside && plainBorder) clear.borderWidth = 0;
  const innerR = plainBorder ? r : Math.max(0, r - (flat.borderWidth || 0));
  // Csillanás helyett vékony keret; a saját színes keretű kártyák megtartják a magukét.
  const thin = noShine && flatRim && plainBorder;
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
        {!inside && !noShine && <LiquidShine r={r} />}
        {!inside && thin && <FlatRim r={r} />}
      </View>
      {children}
      {inside && !noShine && <LiquidShine r={innerR} k={rimInside ? WIDE_RIM_K : 1} />}
      {inside && thin && <FlatRim r={innerR} />}
    </Tag>
  );
}
