import React from 'react';
import { View, StyleSheet } from 'react-native';
import { DepthContext } from '../../theme/motion';
import { depthKey, LookContext } from '../../theme/theme';

const SHEEN_N = 24;

const sheenCache = {};

// A gradiens színmegállói (24 db) egy nézet backgroundImage-ébe kerülnek.
// Pozitív érték = fehér réteg, negatív = fekete réteg (felülről lefelé).
const sheenStops = (pill, k) => {
  const key = `${pill ? 'p' : 'n'}${k}`;
  if (sheenCache[key]) return sheenCache[key];
  const out = [];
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
    v *= k;
    out.push({ offset: t, color: v >= 0 ? '#ffffff' : '#000000', opacity: Math.abs(v) });
  }
  sheenCache[key] = out;
  return out;
};

// A nyugalmi magasságra illesztett gradiens (gyorsítótárazva, nem hook).
const fitCache = {};
const fitStops = (base, pill, H, rest, k) => {
  if (!pill || rest >= H) return base;
  const key = `${H}-${rest}-${k}`;
  if (fitCache[key]) return fitCache[key];
  const p0 = (H - rest) / 2 / H;
  const span = 1 - 2 * p0;
  const mapped = base.map((st) => ({ ...st, offset: p0 + st.offset * span }));
  return (fitCache[key] = [{ ...base[0], offset: 0 }, ...mapped, { ...base[base.length - 1], offset: 1 }]);
};

// Egyetlen natív nézet gradienssel (SVG és külön sorok nélkül): React Native `backgroundImage` (linear-gradient).
// A sztringek gyorsítótárazva, így renderenként nem épülnek újra.
const gradCache = {};
const gradientOf = (key, stops) => {
  if (gradCache[key]) return gradCache[key];
  const parts = stops.map((st) => {
    const c = st.color === '#ffffff' ? '255,255,255' : '0,0,0';
    return `rgba(${c},${+st.opacity.toFixed(4)}) ${+(st.offset * 100).toFixed(2)}%`;
  });
  return (gradCache[key] = `linear-gradient(to bottom, ${parts.join(', ')})`);
};

// A felső fény: egyetlen 2 px magas sáv, vízszintesen széles, sima (harang alakú) elhalványulással a teljes szélességen,
// sok színmegállóval, így nincs sávosodás és nincs éles vég.
const shineCache = {};
const shineOf = (peak) => {
  const key = String(peak);
  if (shineCache[key]) return shineCache[key];
  const N = 17;
  const stops = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1); // 0..1
    const x = (t - 0.5) * 2; // -1..1
    const g = Math.exp(-(x * x) / 0.32); // harang, a széleken ~0
    stops.push(`rgba(255,255,255,${+(peak * g).toFixed(4)}) ${+(t * 100).toFixed(2)}%`);
  }
  return (shineCache[key] = `linear-gradient(to right, ${stops.join(', ')})`);
};

function GlassSheenImpl({ r = 14, k = 1, size, span, inset, shine, flatBottom, part }) {
  const depth = React.useContext(DepthContext);
  const look = React.useContext(LookContext);
  if (!(part ? look[depthKey(part)] : depth.on)) return null;
  const ins = inset || {};
  const a = (v) => `rgba(255,255,255,${+(v * k).toFixed(3)})`;
  const base = sheenStops(!!size, k);
  const H = size ? size.h : 0;
  const rest = size && size.rest ? size.rest : H;
  // A pirula nyomáskor szimmetrikusan megnő: a gradiens a nyugalmi magasságra van
  // illesztve, fölötte/alatta a szélső érték folytatódik, így sosem ér véget.
  const stops = fitStops(base, !!size, H, rest, k);
  const gkey = `${size ? `p${H}-${rest}` : 'n'}-${k}`;
  const showShine = !size || !!shine;
  const radius = flatBottom ? { borderTopLeftRadius: r, borderTopRightRadius: r } : { borderRadius: r };
  // A burkoló adja a formát (kerekítés + levágás) és a szegélyt; benne egyetlen gradiens-nézet.
  const fill = size
    ? { position: 'absolute', left: 0, top: '50%', marginTop: -size.h / 2, width: size.w, height: size.h }
    : span
    ? { position: 'absolute', left: 0, top: 0, width: span.w, height: '100%' }
    : StyleSheet.absoluteFill;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: -(ins.t || 0),
        left: -(ins.l || 0),
        right: -(ins.r || 0),
        bottom: -(ins.b || 0),
        ...radius,
        overflow: 'hidden',
        borderWidth: 1,
        ...(flatBottom ? { borderBottomWidth: 0 } : null),
        borderTopColor: a(0.2),
        borderLeftColor: a(0.1),
        borderRightColor: a(0.1),
        borderBottomColor: a(0.06),
      }}
    >
      <View pointerEvents="none" style={[fill, { backgroundImage: gradientOf(gkey, stops) }]} />
      {showShine && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundImage: shineOf(+(0.22 * k).toFixed(3)) }} />}
    </View>
  );
}

const sameSheen = (a, b) =>
  a.r === b.r &&
  a.k === b.k &&
  !!a.shine === !!b.shine &&
  !!a.flatBottom === !!b.flatBottom &&
  a.part === b.part &&
  (a.size ? a.size.h : 0) === (b.size ? b.size.h : 0) &&
  (a.size ? a.size.w : 0) === (b.size ? b.size.w : 0) &&
  (a.span ? a.span.w : 0) === (b.span ? b.span.w : 0) &&
  (a.size ? a.size.rest || 0 : 0) === (b.size ? b.size.rest || 0 : 0) &&
  (a.inset ? a.inset.t : 0) === (b.inset ? b.inset.t : 0) &&
  (a.inset ? a.inset.r : 0) === (b.inset ? b.inset.r : 0) &&
  (a.inset ? a.inset.b : 0) === (b.inset ? b.inset.b : 0) &&
  (a.inset ? a.inset.l : 0) === (b.inset ? b.inset.l : 0);

export const GlassSheen = React.memo(GlassSheenImpl, sameSheen);

export const borderInset = (st) => {
  const w = (v) => (typeof v === 'number' ? v : typeof st.borderWidth === 'number' ? st.borderWidth : 0);
  return { t: w(st.borderTopWidth), r: w(st.borderRightWidth), b: w(st.borderBottomWidth), l: w(st.borderLeftWidth) };
};