import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path, RadialGradient } from 'react-native-svg';
import { OCTO_HILL_TILE, OCTO_TILE, octoRand } from './octoEngine';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

// </octo-logic>

export const OctoPipePart = React.memo(function OctoPipePart({ left, top, w, h, cap, shade }) {
  return (
    <View
      style={{
        position: 'absolute',
        left,
        top,
        width: w,
        height: h,
        backgroundColor: '#73bf2e',
        borderWidth: 3,
        borderColor: '#2f5a12',
        borderRadius: cap ? 5 : 0,
        overflow: 'hidden',
      }}
    >
      <View style={{ position: 'absolute', left: 5, top: 0, bottom: 0, width: 9, backgroundColor: '#a8e86a' }} />
      <View style={{ position: 'absolute', left: 16, top: 0, bottom: 0, width: 4, backgroundColor: 'rgba(255,255,255,0.14)' }} />
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 14, backgroundColor: '#56902a' }} />
      <View style={{ position: 'absolute', right: 14, top: 0, bottom: 0, width: 8, backgroundColor: 'rgba(40,80,10,0.28)' }} />
      {shade === 'bottom' && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 12, backgroundColor: 'rgba(0,25,0,0.3)' }} />}
      {shade === 'top' && <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 12, backgroundColor: 'rgba(0,25,0,0.3)' }} />}
    </View>
  );
});

const OCTO_RAYS = [
  [0.06, 22, 0.32, 0.18],
  [0.22, 34, 0.42, 0.24],
  [0.41, 18, 0.3, 0.16],
  [0.58, 40, 0.46, 0.26],
  [0.76, 24, 0.34, 0.2],
  [0.92, 30, 0.4, 0.22],
];

export const OctoBackdrop = React.memo(function OctoBackdrop({ w, h }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="octoflapSea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7fdcff" />
            <Stop offset="0.3" stopColor="#35aee6" />
            <Stop offset="0.65" stopColor="#1670b8" />
            <Stop offset="1" stopColor="#08376f" />
          </LinearGradient>
          <LinearGradient id="octoflapRay" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity="0.34" />
            <Stop offset="0.7" stopColor="#ffffff" stopOpacity="0.05" />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="octoflapSurf" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
          <RadialGradient id="octoflapVig" cx="50%" cy="42%" r="78%">
            <Stop offset="0.5" stopColor="#021a3d" stopOpacity="0" />
            <Stop offset="1" stopColor="#021a3d" stopOpacity="0.6" />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill="url(#octoflapSea)" />
        {OCTO_RAYS.map((r, i) => {
          const x0 = w * r[0];
          const tw = r[1] * (w / 390);
          const slant = h * r[2];
          return (
            <Path
              key={i}
              d={`M${x0} 0 L${x0 + tw} 0 L${x0 + tw * 3.2 + slant} ${h * 0.92} L${x0 - tw * 0.6 + slant} ${h * 0.92} Z`}
              fill="url(#octoflapRay)"
              opacity={r[3] + 0.3}
            />
          );
        })}
        <Rect x={0} y={0} width={w} height={h * 0.14} fill="url(#octoflapSurf)" />
        <Rect x={0} y={0} width={w} height={h} fill="url(#octoflapVig)" />
      </Svg>
    </View>
  );
});

export const OctoFog = React.memo(function OctoFog({ w, ph }) {
  const hh = Math.round(ph * 0.55);
  return (
    <View style={{ position: 'absolute', left: 0, top: ph - hh, width: w, height: hh }} pointerEvents="none">
      <Svg width={w} height={hh}>
        <Defs>
          <LinearGradient id="octoflapFog" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3fa9e6" stopOpacity="0" />
            <Stop offset="1" stopColor="#3fa9e6" stopOpacity="0.42" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={w} height={hh} fill="url(#octoflapFog)" />
      </Svg>
    </View>
  );
});

export const OctoFish = React.memo(function OctoFish({ w, color }) {
  return (
    <Svg width={w} height={w / 2} viewBox="0 0 40 20">
      <Path d="M2 10 C8 1.5 22 1.5 30 10 C22 18.5 8 18.5 2 10 Z" fill={color} />
      <Path d="M28 10 L39 2.5 L39 17.5 Z" fill={color} />
      <Circle cx={8} cy={8.4} r={1.3} fill="#bfe8ff" opacity={0.8} />
    </Svg>
  );
});

export const OctoKelp = React.memo(function OctoKelp({ idx, w, h, color, sw, count }) {
  const r = octoRand(idx);
  const paths = [];
  for (let i = 0; i < count; i++) {
    const x = 14 + r(i * 3 + 1) * (w - 28);
    const hh = h * (0.5 + 0.5 * r(i * 3 + 2));
    const sway = (r(i * 3 + 3) - 0.5) * 40;
    paths.push(
      `M${x.toFixed(1)} ${h} C${(x - 18 + sway * 0.3).toFixed(1)} ${(h - hh * 0.35).toFixed(1)} ${(x + 18 + sway).toFixed(1)} ${(h - hh * 0.65).toFixed(1)} ${(x + sway * 0.5).toFixed(1)} ${(h - hh).toFixed(1)}`
    );
  }
  return (
    <Svg width={w} height={h}>
      {paths.map((dd, i) => (
        <Path key={i} d={dd} stroke={color} strokeWidth={sw} strokeLinecap="round" fill="none" />
      ))}
    </Svg>
  );
});

export const OctoHill = React.memo(function OctoHill({ idx, maxH, color }) {
  const r = octoRand(idx);
  const w = Math.round(OCTO_HILL_TILE * (0.7 + r(1) * 0.3));
  const h = Math.min(maxH, Math.round(w * (0.22 + 0.26 * r(2))));
  const left = Math.round(r(3) * (OCTO_HILL_TILE - w));
  return (
    <View style={{ width: OCTO_HILL_TILE, height: maxH, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left, top: maxH - h, width: w, height: w, borderRadius: w / 2, backgroundColor: color }} />
    </View>
  );
});

export const OctoGroundTile = React.memo(function OctoGroundTile({ idx, gh }) {
  const r = octoRand(idx);
  const weed = r(9) > 0.78;
  const stones = [0, 1, 2].map((k) => ({
    left: Math.round(r(10 + k) * (OCTO_TILE - 18)),
    top: 46 + 12 + Math.round(r(20 + k) * Math.max(8, gh - 36)),
    w: Math.round(8 + r(30 + k) * 10),
    h: Math.round(5 + r(40 + k) * 4),
  }));
  return (
    <View style={{ width: OCTO_TILE, height: gh + 46 }}>
      {weed && (
        <View style={{ position: 'absolute', left: Math.round(r(5) * (OCTO_TILE - 30)), top: 0 }}>
          <Svg width={30} height={46} viewBox="0 0 30 46">
            <Path d="M8 46 C2 34 14 28 8 12" stroke="#1f7a44" strokeWidth={4.5} strokeLinecap="round" fill="none" />
            <Path d="M22 46 C16 36 27 30 22 16" stroke="#1f7a44" strokeWidth={4.5} strokeLinecap="round" fill="none" />
            <Path d="M15 46 C9 32 21 24 15 4" stroke="#2e9e5b" strokeWidth={4.5} strokeLinecap="round" fill="none" />
          </Svg>
        </View>
      )}
      {stones.map((st, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: st.left,
            top: st.top,
            width: st.w,
            height: st.h,
            borderRadius: st.h,
            backgroundColor: i === 1 ? '#b8924a' : '#c7a45e',
          }}
        />
      ))}
    </View>
  );
});

const octoShadow = {
  textShadowColor: 'rgba(0,0,0,0.55)',
  textShadowOffset: { width: 0, height: 2 },
  textShadowRadius: 5,
};

export const octoStyles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: '#0b4f94', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  center: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  score: { color: '#fff', fontSize: 68, fontWeight: '900', ...octoShadow },
  title: { color: '#fff', fontSize: 40, fontWeight: '900', letterSpacing: 1, ...octoShadow },
  subtitle: { color: '#bfe8ff', fontSize: 15, fontWeight: '800', letterSpacing: 7, marginTop: 2, ...octoShadow },
  hint: { color: '#fff', fontSize: 18, fontWeight: '700', ...octoShadow },
  boardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, paddingHorizontal: 8, borderRadius: 10, gap: 10 },
  rank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rankTxt: { fontSize: 13, fontWeight: '900' },
  boardName: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '700' },
  boardDate: { color: '#7fb8e0', fontSize: 12, fontWeight: '600' },
  boardScore: { color: '#fff', fontSize: 18, fontWeight: '900', minWidth: 34, textAlign: 'right' },
  bestTxt: { color: '#d8f1ff', fontSize: 15, fontWeight: '700', marginTop: 8, ...octoShadow },
  card: {
    width: 290,
    maxWidth: '88%',
    backgroundColor: 'rgba(6,38,78,0.94)',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#7fd0ff',
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  cardTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 14 },
  statRow: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around', marginBottom: 6 },
  statBox: { alignItems: 'center', minWidth: 90 },
  statLabel: { color: '#9fd8ff', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  statVal: { color: '#fff', fontSize: 42, fontWeight: '900', marginTop: 2 },
  badge: { backgroundColor: C.yellow, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, marginTop: 4 },
  badgeTxt: { color: '#4a3500', fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
  btnMain: { flex: 1, height: 46, borderRadius: 14, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  btnMainTxt: { color: '#06260f', fontSize: 16, fontWeight: '800' },
  btnSide: { flex: 1, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  btnSideTxt: { color: '#fff', fontSize: 16, fontWeight: '700' },
}), { keepBorders: true });