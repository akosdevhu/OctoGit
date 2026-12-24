import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { LiquidShine, PANEL_GLASS, GlassSourceContext } from './LiquidShine';
import { useGlassStage } from './GlassLayer';
import { CARD_LOOK } from './GlassCard';
import { useWallpaper } from '../../storage/wallpaper';

// Élő üveg akkor van, ha a telefon tudja (Android 13+), van háttérkép és van színpad.
export function useLiveGlass(on) {
  const hasWallpaper = !!useWallpaper().uri;
  const stage = useGlassStage();
  return !!on && PANEL_GLASS && hasWallpaper && !!stage;
}

// Egy elem teljes üvegrétege (élő üveg + fényperem). ELSŐ gyerekként kell betenni.
export function LiquidFill({ r, live }) {
  const source = React.useContext(GlassSourceContext);
  const Glass = live ? GlassLib.AndroidGlassView : null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!!Glass && (
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Glass pointerEvents="none" backdropSource={`${source}-wall`} theme="dark" {...CARD_LOOK} cornerRadius={r} style={StyleSheet.absoluteFill} />
        </View>
      )}
      <LiquidShine r={r} />
    </View>
  );
}
