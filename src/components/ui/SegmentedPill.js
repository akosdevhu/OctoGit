import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Animated, PanResponder, Easing } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { GlassSheen } from '../glass/GlassSheen';
import { RIM_STOPS } from '../glass/LiquidShine';
import { LiquidFill, useLiveGlass } from '../glass/LiquidFill';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { makePillEngine } from '../../navigation/CapsuleNav';
import { sharedStyles } from '../../styles/shared';
import { C, GLASS } from '../../theme/colors';
import { FLAT_SHADOW } from '../../theme/motion';
import { isM3, noBorders, partKit, themedStyles, useDepth } from '../../theme/theme';

// Klasszikus kit: 44 dp-s tálca 4 dp-s belső margóval, a csúszka nő érintésre.
// Material 3: 40 dp-s körvonalas szegmentált gomb (1 dp keret), a kijelölt rész secondaryContainer, nincs növekedés.
const geoFor = (m3) => ({ pad: m3 ? 0 : 4, h: m3 ? 38 : 36, grow: m3 ? 0 : 3, border: m3 ? 2 : 0 });

const AnimatedRect = Animated.createAnimatedComponent(Rect);
let rimSeq = 0;

// Ugyanaz a fényperem, mint a LiquidShine, de a mérete a jelölő animált értékeiből jön (nem onLayoutból),
// így nyúlás és összenyomódás közben sem marad le. A vászon fix méretű, csak a téglalap változik.
function ThumbShine({ width, height, maxW, maxH }) {
  const [id] = useState(() => `segShine${++rimSeq}`);
  const atLeast0 = (v) => v.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' });
  const rw = atLeast0(Animated.subtract(width, 1));
  const rh = atLeast0(Animated.subtract(height, 1));
  const radius = Animated.multiply(rh, 0.5);
  return (
    <Svg width={maxW} height={maxH} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {RIM_STOPS.map(([at, a]) => (
            <Stop key={at} offset={at} stopColor="#fff" stopOpacity={a} />
          ))}
        </LinearGradient>
      </Defs>
      <AnimatedRect x={0.5} y={0.5} width={rw} height={rh} rx={radius} ry={radius} fill="none" stroke={`url(#${id})`} strokeWidth={1} />
    </Svg>
  );
}

export const SegmentedPill = React.memo(function SegmentedPill({ options, onChange, onDrag, ctl, getInit, backdrop }) {
  const depthOn = useDepth('seg');
  const m3 = isM3('seg');
  const liquid = partKit('seg') === 'liquidglass';
  const live = useLiveGlass(liquid, !!backdrop);
  const { pad: SEG_PAD, h: baseH, grow: baseGrow, border } = geoFor(m3);
  // Liquid Glass fejlécnél a váltó a felső gombsorhoz igazodik: ugyanolyan magas, és ugyanott kezdődik és ér véget.
  const inline = partKit('head') === 'liquidglass';
  const trayH = inline ? 46 : m3 ? 40 : 44;
  const SEG_H = baseH + trayH - (m3 ? 40 : 44);
  const SEG_GROW = liquid ? 9 : baseGrow; // üvegnél lenyomva túlnő a tálcán, mint az alsó sávon
  const hooks = useRef({ move: () => {}, rest: () => {} }).current;
  hooks.spring = liquid ? { kF: 380, cF: 29, kS: 150, cS: 15 } : undefined; // az alsó sáv rugózása
  const direct = useRef(false);
  const [w, setW] = useState(0);
  const n = options.length;
  const segW = Math.max(0, w - 2 * SEG_PAD - border) / n;
  const grow = useRef(new Animated.Value(0)).current;
  const animGrow = (to) => Animated.timing(grow, { toValue: to, duration: 140, useNativeDriver: false }).start();
  const pillL = useRef(new Animated.Value(SEG_PAD)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const init = useRef(getInit ? getInit() : 0).current;
  const tp = useRef(new Animated.Value(init)).current;
  const cur = useRef(init);
  const geo = useRef({ left: [], full: [] });
  // A jelölő a fülek ténylegesen lemért helyét követi (nem a tálca szélességéből számolt értéket), így mindig
  // pontosan a felirat mögött van, bármekkora is a keret vagy a belső margó. Mérés előtt a számolt érték él.
  const [items, setItems] = useState({});
  const [laneX, setLaneX] = useState(0);
  const at = (i) => items[options[i].key];
  geo.current = {
    left: options.map((_, i) => (at(i) ? at(i).x - laneX : SEG_PAD + i * segW)),
    full: options.map((_, i) => (at(i) ? at(i).width : segW)),
  };
  const geoKey = JSON.stringify(geo.current);
  const measure = (key) => (e) => {
    const { x, width } = e.nativeEvent.layout;
    setItems((m) => (m[key] && m[key].x === x && m[key].width === width ? m : { ...m, [key]: { x, width } }));
  };
  const engine = useRef(null);
  if (!engine.current) engine.current = makePillEngine(pillL, pillW, squash, init, () => geo.current, hooks);
  useEffect(() => () => engine.current.stop(), []);
  useEffect(() => {
    const id = tp.addListener(({ value }) => {
      cur.current = value;
      if (!direct.current) engine.current.setTarget(value);
    });
    return () => tp.removeListener(id);
  }, [tp]);
  useEffect(() => {
    if (segW > 0) engine.current.jump(cur.current);
  }, [segW, n, geoKey]);
  useEffect(() => {
    tp.setValue(cur.current);
    if (segW > 0) engine.current.jump(cur.current);
  }, [depthOn]);
  useEffect(() => {
    if (!ctl) return;
    ctl.current = {
      follow: (p) => {
        direct.current = false;
        tp.stopAnimation();
        tp.setValue(p);
      },
      goTo: (t) => {
        // Üvegnél a jelölő egyből a célra rugózik; a feliratszín továbbra is a tp animációt követi.
        direct.current = liquid;
        if (liquid) engine.current.setTarget(t);
        Animated.timing(tp, { toValue: t, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      },
    };
  }, [ctl, tp, liquid]);
  const h = useRef({});
  const drag = useRef({ base: 0, dx: 0, cur: 0 });
  h.current = { onChange, onDrag, segW, n };
  const finish = () => {
    animGrow(0);
    h.current.onDrag && h.current.onDrag(false);
    h.current.onChange(Math.max(0, Math.min(h.current.n - 1, Math.round(drag.current.cur))));
  };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        tp.stopAnimation();
        direct.current = false;
        const b = cur.current;
        drag.current = { base: b, dx: g.dx, cur: b };
        animGrow(1);
        h.current.onDrag && h.current.onDrag(true);
      },
      onPanResponderMove: (_, g) => {
        const d = drag.current;
        const seg = h.current.segW || 1;
        d.cur = Math.max(0, Math.min(h.current.n - 1, d.base + (g.dx - d.dx) / seg));
        tp.setValue(d.cur);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    })
  ).current;
  // A jelölő magassága és szélessége: a nézet és a fényperem ugyanebből dolgozik.
  const thumbH = Animated.subtract(grow.interpolate({ inputRange: [0, 1], outputRange: [SEG_H, SEG_H + 2 * SEG_GROW] }), squash);
  const thumbW = Animated.add(pillW, grow.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * SEG_GROW] }));
  // A jelölő fentről és lentről ugyanakkora közzel van rögzítve, így a két rés mindig egyforma.
  const gap = (trayH - SEG_H) / 2 - (m3 ? 1 : 0); // M3-ban a tálca 1 dp-s kerete is beleszámít
  const thumbInset = Animated.add(grow.interpolate({ inputRange: [0, 1], outputRange: [gap, gap - SEG_GROW] }), Animated.multiply(squash, 0.5));
  return (
    <View style={[styles.segWrap, inline && styles.segWrapInline]}>
      <View
        style={[styles.segPill, m3 && styles.segPillM3, m3 && noBorders() && { borderWidth: 1, borderColor: 'transparent' }, liquid && styles.segClear, liquid && backdrop && styles.segOver, live && styles.segLive, inline && { height: trayH, borderRadius: trayH / 2 }]}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        {liquid && <LiquidFill r={trayH / 2} live={live} backdrop={backdrop} />}
        {/* A jelölő sávja ugyanaz a doboz, amit a tálca üvege is kitölt. */}
        <View pointerEvents="none" style={styles.segThumbLane} onLayout={(e) => setLaneX(e.nativeEvent.layout.x)}>
          {segW > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.segThumb,
                !depthOn && FLAT_SHADOW,
                liquid && [FLAT_SHADOW, styles.segThumbGlass],
                {
                  top: thumbInset,
                  bottom: thumbInset,
                  left: Animated.subtract(pillL, grow.interpolate({ inputRange: [0, 1], outputRange: [0, SEG_GROW] })),
                  width: thumbW,
                },
              ]}
            >
              {liquid && <ThumbShine width={thumbW} height={thumbH} maxW={w + 2 * SEG_GROW} maxH={SEG_H + 2 * SEG_GROW + 8} />}
              {!liquid && <GlassSheen r={40} part="seg" size={{ w: Math.max(w, 480), h: SEG_H + 2 * SEG_GROW + 3, rest: SEG_H }} />}
            </Animated.View>
          )}
        </View>
        {options.map((o, i) => (
          <Btn key={o.key} onLayout={measure(o.key)} style={styles.segItem} onPress={() => onChange(i)} activeOpacity={0.8}>
            <Text numberOfLines={1} style={[sharedStyles.segText, m3 && styles.segTextM3]}>{tr(o.label)}</Text>
            <Animated.View
              key={depthOn ? 'g' : 'f'}
              pointerEvents="none"
              style={[
                styles.segOnLayer,
                { opacity: tp.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' }) },
              ]}
            >
              <Text numberOfLines={1} style={[sharedStyles.segText, m3 && styles.segTextM3, styles.segTextOn]}>{tr(o.label)}</Text>
            </Animated.View>
          </Btn>
        ))}
      </View>
    </View>
  );
});

const styles = themedStyles(() => ({
  segWrap: { paddingLeft: 14, paddingRight: 14, paddingTop: 12, paddingBottom: 8 },
  segWrapInline: { paddingLeft: 11, paddingRight: 16, paddingTop: 8 },
  segPill: {
    flexDirection: 'row',
    height: 44,
    borderRadius: 22,
    backgroundColor: C.gray,
    padding: 4,
  },
  segClear: { backgroundColor: 'rgba(255,255,255,0.07)' },
  // Tartalom fölött lebegve, élő üveg nélkül: sötétebb, de áttetsző, hogy a felirat olvasható maradjon.
  segOver: { backgroundColor: 'rgba(30,30,32,0.85)' },
  segLive: { backgroundColor: 'transparent' },
  segThumbGlass: { backgroundColor: 'rgba(255,255,255,0.09)' },
  segPillM3: { height: 40, padding: 0, backgroundColor: noBorders() ? C.gray : 'transparent', borderWidth: 1, borderColor: C.mdBorder },
  segTextM3: { fontWeight: '500', fontSize: 14, letterSpacing: 0.1, color: C.soft },
  segThumbLane: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, },
  segThumb: { position: 'absolute', borderRadius: 40, backgroundColor: isM3('seg') ? C.btn : C.btnHi, ...(isM3('seg') ? null : GLASS) },
  // Saját lekerekítés: a nyomás-hullám és az állapotréteg a pirulát követi, nem téglalapot rajzol.
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', zIndex: 2, elevation: 4, borderRadius: 40, backgroundColor: 'transparent' },
  segOnLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  segTextOn: { color: C.text },
}));