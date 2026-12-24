import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { GlassLib } from '../../lib/optional';

// iOS-szerű Liquid Glass fényperem: a fény átlósan (bal felülről) éri az üveget, ezért a bal felső és a
// szemközti jobb alsó sarok csillog, a másik két sarok felé a fény szinte teljesen elhal.
// [hely az átlón (0 = bal fent, 1 = jobb lent), fehér átlátszatlansága]
export const RIM_STOPS = [
  [0, 0.2],
  [0.2, 0.09],
  [0.5, 0.02],
  [0.8, 0.07],
  [1, 0.15],
];

// Az abszolút gyerek a kereten BELÜL kezdődik: ennyivel kell kitolni, hogy a fényperem pontosan az elem szélén fusson.
export const outsetOf = (inset) => (inset ? { top: -inset.t, left: -inset.l, right: -inset.r, bottom: -inset.b } : null);

let shineSeq = 0;

export const LiquidShine = React.memo(function LiquidShine({ r = 14, inset, k = 1 }) {
  const [id] = React.useState(() => `liquidShine${++shineSeq}`);
  const [size, setSize] = React.useState(null);
  const onLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
  };

  // w vastagságú vonal a perem mentén, teljesen a formán belül.
  const rim = (w, opacity) => (
    <Rect
      x={w / 2}
      y={w / 2}
      width={size.w - w}
      height={size.h - w}
      rx={Math.max(0, Math.min(r, size.w / 2, size.h / 2) - w / 2)}
      fill="none"
      stroke={`url(#${id})`}
      strokeWidth={w}
      strokeOpacity={opacity}
    />
  );

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, outsetOf(inset)]} onLayout={onLayout}>
      {!!size && size.w > 4 && size.h > 4 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              {RIM_STOPS.map(([at, a]) => (
                <Stop key={at} offset={at} stopColor="#fff" stopOpacity={a} />
              ))}
            </LinearGradient>
          </Defs>
          {/* csak egy vékony fényvonal, belső derengés nélkül */}
          {rim(1, k)}
        </Svg>
      )}
    </View>
  );
});

// Ugyanaz az élő (hátteret elmosó) üveg, mint az alsó sáv mögött. Android 13+ kell hozzá.
export const PANEL_GLASS = Platform.OS === 'android' && Platform.Version >= 33 && !!(GlassLib && GlassLib.AndroidGlassView);

// Az ablak háttérforrásának neve (a GlassStage adja meg, lásd GlassLayer.js).
export const GlassSourceContext = React.createContext('screen');

// A panelek (menük, alertek, lapok) üvege: sima átlátszó, csak elmosás, semmi szín.
// refraction: false = nincs lencsehatás, így nagy felületen nem tükrözi vissza csíkokban a hátteret a széleken.
const PANEL_LOOK = {
  tintColor: 'rgba(0,0,0,0)', // ha olvashatóbb (sötétebb) kell: pl. 'rgba(0,0,0,0.3)'
  blurRadius: 10,
  refraction: false,
};

// Külön nézetekbe csomagolva: a natív üveg magasságot (elevation) ad magának, és enélkül a panel tartalma
// és a vékony perem fölé rajzolódna.
// bleed: ennyivel nyúlik a panel alja alá (a felhúzható lapoknál).
export function LiquidPanel({ r = 24, bleed = 0 }) {
  const source = React.useContext(GlassSourceContext);
  const Glass = PANEL_GLASS ? GlassLib.AndroidGlassView : null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, bleed ? { bottom: -bleed } : null]}>
      <View collapsable={false} style={StyleSheet.absoluteFill}>
        {Glass ? <Glass pointerEvents="none" backdropSource={source} theme="dark" {...PANEL_LOOK} cornerRadius={r} style={StyleSheet.absoluteFill} /> : null}
      </View>
      <LiquidShine r={r} />
    </View>
  );
}
