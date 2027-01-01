import React from 'react';
import { View, StyleSheet } from 'react-native';
import { GlassLib } from '../../lib/optional';
import { LiquidShine, PANEL_GLASS } from './LiquidShine';

import { useGlassOff, AMOLED } from '../../storage/glassOff';

// Melyik háttérforrást mintavételezze az üveg (külön ablakban nem a "screen").
export const PillSourceContext = React.createContext('screen');

// Színezés nélküli üveg a fejléc elemei mögé. A "screen" forrást mintavételezi (mint az alsó sáv),
// így a mögé görgő tartalom látszik benne. ELSŐ gyerekként kell betenni.
export function GlassPill({ r }) {
  const source = React.useContext(PillSourceContext);
  const off = useGlassOff();
  const Glass = !off && PANEL_GLASS ? GlassLib.AndroidGlassView : null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {off && <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: AMOLED }]} />}
      {!!Glass && (
        // Külön nézetben, különben a natív üveg a fényperem fölé rajzolódik.
        <View collapsable={false} style={StyleSheet.absoluteFill}>
          <Glass
            pointerEvents="none"
            backdropSource={source}
            theme="dark"
            tintColor="transparent"
            fallbackColor="transparent"
            blurRadius={4}
            uniforms={{ saturation: 1 }}
            cornerRadius={r}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}
      <LiquidShine r={r} />
    </View>
  );
}
