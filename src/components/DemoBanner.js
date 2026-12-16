import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Text as SvgText } from 'react-native-svg';
import { sharedStyles } from '../styles/shared';
import { DepthContext } from '../theme/motion';

export const demoHue = (str) => {
  let h = 0;
  const t = String(str || '');
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360;
  return h;
};

export const hslHex = (h, sat, lig) => {
  const sN = sat / 100;
  const lN = lig / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = sN * Math.min(lN, 1 - lN);
  const f = (n) => Math.round(255 * (lN - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

export const isDemoImg = (u) => String(u || '').indexOf('demo:') === 0;

export function DemoBanner({ owner, name }) {
  const h = demoHue(`${owner}/${name}`);
  const c1 = hslHex(h, 55, 24);
  const c2 = hslHex((h + 45) % 360, 60, 11);
  const ac = hslHex((h + 20) % 360, 75, 62);
  const gid = `db${h}`;
  const depthOn = React.useContext(DepthContext).on;
  return (
    <View style={[sharedStyles.feedBanner, { overflow: 'hidden' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 640 320" preserveAspectRatio="xMidYMid slice">
        {depthOn ? (
          <>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={c1} />
                <Stop offset="1" stopColor={c2} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="640" height="320" fill={`url(#${gid})`} />
            <Circle cx="540" cy="70" r="120" fill={ac} opacity="0.2" />
            <Circle cx="610" cy="300" r="90" fill={ac} opacity="0.14" />
            <Circle cx="70" cy="340" r="110" fill="#ffffff" opacity="0.06" />
          </>
        ) : (
          <Rect x="0" y="0" width="640" height="320" fill={c1} />
        )}
        <SvgText x="40" y="150" fill="#ffffff" fontSize="44" fontWeight="800">{String(name || '')}</SvgText>
        <SvgText x="40" y="192" fill="#ffffff" opacity="0.7" fontSize="24">{String(owner || '')}</SvgText>
        <Rect x="40" y="224" width="64" height="6" rx="3" fill={ac} />
      </Svg>
    </View>
  );
}
