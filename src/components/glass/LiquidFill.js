import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { LiquidShine, outsetOf, PANEL_GLASS, GlassSourceContext } from './LiquidShine';
import { useGlassStage } from './GlassLayer';
import { CARD_LOOK } from './cardLook';
import { useWallpaper } from '../../storage/wallpaper';

import { useGlassOff, AMOLED } from '../../storage/glassOff';

// Élő üveg akkor van, ha a telefon tudja (Android 13+), van színpad, és van mit elmosni:
// háttérkép, vagy saját háttérforrás (hasSource, pl. a lista a lebegő pirula mögött).
export function useLiveGlass(on, hasSource) {
  const hasWallpaper = !!useWallpaper().uri;
  const stage = useGlassStage();
  const off = useGlassOff();
  return !off && !!on && PANEL_GLASS && (hasWallpaper || !!hasSource) && !!stage;
}

// Egy elem teljes üvegrétege (élő üveg + fényperem). ELSŐ gyerekként kell betenni.
// inset: az elem keretvastagsága. shine={false}: a fényperemet a hívó rajzolja meg (lebegő keresők).
export function LiquidFill({ r, live, inset, shine = true, backdrop }) {
  const source = React.useContext(GlassSourceContext);
  const off = useGlassOff();
  const Glass = live && !off ? GlassLib.AndroidGlassView : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, outsetOf(inset)]}>
      {off && <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: AMOLED }]} />}
      {!!Glass && (
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Glass pointerEvents="none" backdropSource={backdrop || `${source}-wall`} theme="dark" {...CARD_LOOK} cornerRadius={r} style={StyleSheet.absoluteFill} />
        </View>
      )}
      {shine && <LiquidShine r={r} />}
    </View>
  );
}
