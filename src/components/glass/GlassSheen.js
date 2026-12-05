import React from 'react';
import { View, StyleSheet } from 'react-native';
import { DepthContext } from '../../theme/motion';

const SHEEN_N = 24;

const sheenCache = {};

const sheenLayers = (pill, k) => {
  const key = `${pill ? 'p' : 'n'}${k}`;
  if (sheenCache[key]) return sheenCache[key];
  const d = [];
  for (let i = 0; i < SHEEN_N; i++) {
    const t = (i + 0.5) / SHEEN_N;
    let v;
    if (pill) {
      v = t < 0.6 ? 0.15 * Math.pow(1 - t / 0.6, 1.6) : -0.09 * Math.pow((t - 0.6) / 0.4, 1.3);
    } else {
      const w = t < 0.62 ? 0.15 * Math.pow(1 - t / 0.62, 1.8) : 0;
      const b = t > 0.45 ? 0.09 * Math.pow((t - 0.45) / 0.55, 1.6) : 0;
      v = w - b;
    }
    d.push(v * k);
  }
  const white = (i) => (i < SHEEN_N ? Math.max(d[i], 0) : 0);
  const black = (i) => (i >= 0 ? Math.max(-d[i], 0) : 0);
  const out = [];
  for (let i = 0; i < SHEEN_N; i++) {
    const wi = white(i) - white(i + 1);
    if (wi > 0.0004) out.push({ style: { top: 0, height: `${(((i + 1) / SHEEN_N) * 100).toFixed(3)}%` }, color: `rgba(255,255,255,${+wi.toFixed(4)})` });
    const bi = black(i) - black(i - 1);
    if (bi > 0.0004) out.push({ style: { top: `${((i / SHEEN_N) * 100).toFixed(3)}%`, bottom: 0 }, color: `rgba(0,0,0,${+bi.toFixed(4)})` });
  }
  sheenCache[key] = out;
  return out;
};

const SHINE_W = [78, 62, 46, 30, 16];

const shineRows = (k) => {
  const rows = [
    { y: 1, peak: 0.3 },
    { y: 2, peak: 0.13 },
    { y: 3, peak: 0.05 },
  ];
  const out = [];
  rows.forEach((r) => {
    SHINE_W.forEach((w, j) => {
      const inc = (r.peak * k) / SHINE_W.length;
      out.push({ key: `${r.y}-${j}`, top: r.y, left: `${((100 - w) / 2).toFixed(2)}%`, width: `${w}%`, color: `rgba(255,255,255,${+inc.toFixed(4)})` });
    });
  });
  return out;
};

function GlassSheenImpl({ r = 14, k = 1, size, inset, shine }) {
  const depth = React.useContext(DepthContext);
  if (!depth.on) return null;
  const ins = inset || {};
  const a = (v) => `rgba(255,255,255,${+(v * k).toFixed(3)})`;
  const layers = sheenLayers(!!size, k);
  const showShine = !size || !!shine;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -(ins.t || 0),
        left: -(ins.l || 0),
        right: -(ins.r || 0),
        bottom: -(ins.b || 0),
        borderRadius: r,
        overflow: 'hidden',
      }}
    >
      {layers.map((l, i) => (
        <View key={i} style={[{ position: 'absolute', left: 0, right: 0, backgroundColor: l.color }, l.style]} />
      ))}
      {showShine &&
        shineRows(k).map((b) => (
          <View key={b.key} style={{ position: 'absolute', top: b.top, left: b.left, width: b.width, height: 1, backgroundColor: b.color }} />
        ))}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: r,
            borderWidth: 1,
            borderTopColor: a(0.2),
            borderLeftColor: a(0.1),
            borderRightColor: a(0.1),
            borderBottomColor: a(0.06),
          },
        ]}
      />
    </View>
  );
}

const sameSheen = (a, b) =>
  a.r === b.r &&
  a.k === b.k &&
  !!a.shine === !!b.shine &&
  (a.size ? a.size.h : 0) === (b.size ? b.size.h : 0) &&
  (a.inset ? a.inset.t : 0) === (b.inset ? b.inset.t : 0) &&
  (a.inset ? a.inset.r : 0) === (b.inset ? b.inset.r : 0) &&
  (a.inset ? a.inset.b : 0) === (b.inset ? b.inset.b : 0) &&
  (a.inset ? a.inset.l : 0) === (b.inset ? b.inset.l : 0);

export const GlassSheen = React.memo(GlassSheenImpl, sameSheen);

export const borderInset = (st) => {
  const w = (v) => (typeof v === 'number' ? v : typeof st.borderWidth === 'number' ? st.borderWidth : 0);
  return { t: w(st.borderTopWidth), r: w(st.borderRightWidth), b: w(st.borderBottomWidth), l: w(st.borderLeftWidth) };
};
