import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Platform, Pressable, Animated, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSheen } from '../components/glass/GlassSheen';
import { CUR_LANG, tr } from '../i18n/index';
import { C } from '../theme/colors';
import { BOTTOM_EXTRA } from '../theme/insets';
import { DepthContext, FLUID_ON } from '../theme/motion';

const NAV_H = 46;

const NAV_ICON = 21;

const NAV_W = 50;

const NAV_PAD = (NAV_W - NAV_ICON) / 2;

export const TABS = [
  { key: 'home', label: 'Főoldal', icon: 'home-outline', iconActive: 'home', lw: 56, lwEn: 43 },
  { key: 'repos', label: 'Repók', icon: 'folder-outline', iconActive: 'folder', lw: 46, lwEn: 46 },
  { key: 'inbox', label: 'Értesítések', icon: 'notifications-outline', iconActive: 'notifications', lw: 84, lwEn: 86 },
  { key: 'feed', label: 'Explore', icon: 'compass-outline', iconActive: 'compass', lw: 54, lwEn: 54 },
];

const lwOf = (t) => (CUR_LANG === 'en' ? t.lwEn : t.lw);

function NavItem({ tab, index, position, unread, onPress }) {
  const p = position.interpolate({
    inputRange: [index - 1, index, index + 1],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });
  const full = NAV_PAD + NAV_ICON + 8 + lwOf(tab) + 14;
  const width = p.interpolate({ inputRange: [0, 1], outputRange: [NAV_W, full] });
  const iconOff = p.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const labelOpacity = p.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });

  return (
    <Pressable onPress={onPress}>
      <Animated.View style={[styles.navItem, { width }]}>
        <View style={styles.navIconBox}>
          <Animated.View style={[styles.navIconLayer, { opacity: iconOff }]}>
            <Ionicons name={tab.icon} size={NAV_ICON} color={C.muted} />
          </Animated.View>
          <Animated.View style={[styles.navIconLayer, { opacity: p }]}>
            <Ionicons name={tab.iconActive} size={NAV_ICON} color={NAV_GREEN} />
          </Animated.View>
          {tab.key === 'inbox' && unread > 0 && (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeText}>{unread}</Text>
            </View>
          )}
        </View>
        <Animated.Text
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[styles.navLabel, { width: lwOf(tab), opacity: labelOpacity, color: NAV_GREEN }]}
        >
          {tr(tab.label)}
        </Animated.Text>
      </Animated.View>
    </Pressable>
  );
}

const NAV_GAP = 4;

const NAV_PADDING = 6;

const navFull = () => TABS.map((t) => NAV_PAD + NAV_ICON + 8 + lwOf(t) + 14);

const NAV_LEFT = TABS.map((_, i) => NAV_PADDING + i * (NAV_W + NAV_GAP));

export function makePillEngine(pillL, pillW, squash, p0, geoFn) {
  const navGeo = { left: NAV_LEFT, full: navFull() };
  const geo = geoFn || (() => navGeo);
  const edgesAt = (pos) => {
    const { left, full } = geo();
    const n = left.length;
    if (n < 2) {
      const l0 = left[0] || 0;
      const w0 = full[0] || 0;
      return { l: l0, r: l0 + w0, w: w0 };
    }
    const p = clamp(pos, 0, n - 1);
    const i = Math.min(Math.floor(p), n - 2);
    const f = p - i;
    const l = left[i] + (left[i + 1] - left[i]) * f;
    const w = full[i] + (full[i + 1] - full[i]) * f;
    return { l, r: l + w, w };
  };
  const e0 = edgesAt(p0);
  const st = { lx: e0.l, lv: 0, rx: e0.r, rv: 0, tp: p0, prev: p0, dir: 1, raf: 0, last: 0 };
  pillL.setValue(e0.l);
  pillW.setValue(e0.w);

  const step = () => {
    st.raf = 0;
    const now = Date.now();
    const dt = Math.min(0.034, Math.max(0.001, (now - st.last) / 1000));
    st.last = now;
    const t = edgesAt(st.tp);
    const dp = st.tp - st.prev;
    st.prev = st.tp;
    if (Math.abs(dp) > 0.0004) st.dir = dp > 0 ? 1 : -1;
    const kF = 380, cF = 26;
    const kS = 150, cS = 10;
    const kl = st.dir > 0 ? kS : kF, cl = st.dir > 0 ? cS : cF;
    const kr = st.dir > 0 ? kF : kS, cr = st.dir > 0 ? cF : cS;
    const sub = 3;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      st.lv += (kl * (t.l - st.lx) - cl * st.lv) * h;
      st.lx += st.lv * h;
      st.rv += (kr * (t.r - st.rx) - cr * st.rv) * h;
      st.rx += st.rv * h;
    }
    if (st.rx < st.lx + 34) st.rx = st.lx + 34;
    const settled =
      Math.abs(t.l - st.lx) < 0.25 && Math.abs(t.r - st.rx) < 0.25 && Math.abs(st.lv) < 3 && Math.abs(st.rv) < 3;
    if (settled) {
      st.lx = t.l;
      st.rx = t.r;
      st.lv = 0;
      st.rv = 0;
      pillL.setValue(t.l);
      pillW.setValue(t.w);
      squash.setValue(0);
      return;
    }
    pillL.setValue(st.lx);
    pillW.setValue(st.rx - st.lx);
    squash.setValue(clamp(((st.rx - st.lx) - t.w) * 0.16, -3, 5));
    st.raf = requestAnimationFrame(step);
  };
  const kick = () => {
    if (!st.raf) {
      st.last = Date.now();
      st.raf = requestAnimationFrame(step);
    }
  };
  return {
    jump: (pos) => {
      const e = edgesAt(pos);
      st.lx = e.l;
      st.rx = e.r;
      st.lv = 0;
      st.rv = 0;
      st.tp = pos;
      st.prev = pos;
      pillL.setValue(e.l);
      pillW.setValue(e.w);
      squash.setValue(0);
    },
    setTarget: (pos) => {
      st.tp = pos;
      if (!FLUID_ON) {
        const e = edgesAt(pos);
        st.lx = e.l;
        st.rx = e.r;
        st.lv = 0;
        st.rv = 0;
        st.prev = pos;
        pillL.setValue(e.l);
        pillW.setValue(e.w);
        squash.setValue(0);
        return;
      }
      kick();
    },
    stop: () => {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    },
  };
}

const NAV_STEP = 60;

const NAV_GROW = 4;

export const NAV_GREEN = '#4ade80';

const NAV_DEPTH = {
  shadowColor: '#000',
  shadowOpacity: 0.65,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 5 },
  elevation: 10,
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function CapsuleNav({ position, onSelect, unread, getPos, onScrubEnd, scrollXJS, width }) {
  const depthOn = React.useContext(DepthContext).on;
  const h = useRef({});
  const pillL = useRef(new Animated.Value(0)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const engine = useRef(null);
  if (!engine.current) engine.current = makePillEngine(pillL, pillW, squash, getPos ? getPos() : 0);
  useEffect(() => () => engine.current.stop(), []);
  const start = useRef({ pos: 0, dx: 0 });
  const dragPos = useRef(new Animated.Value(0)).current;
  const grow = useRef(new Animated.Value(0)).current;
  const animGrow = (to) =>
    Animated.timing(grow, { toValue: to, duration: 140, useNativeDriver: false }).start();
  const [dragging, setDragging] = useState(false);
  const settle = useRef(null);

  const target = (g) =>
    clamp(start.current.pos + (g.dx - start.current.dx) / NAV_STEP, 0, TABS.length - 1);

  const clearSettle = () => {
    if (settle.current) {
      clearInterval(settle.current);
      settle.current = null;
    }
  };
  useEffect(() => clearSettle, []);

  const finish = (g) => {
    const tab = Math.round(target(g));
    animGrow(0);
    Animated.timing(dragPos, { toValue: tab, duration: 160, useNativeDriver: false }).start();
    h.current.onScrubEnd(tab);
    const t0 = Date.now();
    clearSettle();
    settle.current = setInterval(() => {
      const elapsed = Date.now() - t0;
      const arrived = Math.abs(h.current.getPos() - tab) < 0.02;
      if (elapsed > 180 && (arrived || elapsed > 900)) {
        clearSettle();
        setDragging(false);
      }
    }, 30);
  };

  h.current = { getPos, onScrubEnd, finish };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        clearSettle();
        dragPos.stopAnimation();
        const p = h.current.getPos();
        start.current = { pos: p, dx: g.dx };
        dragPos.setValue(p);
        setDragging(true);
        animGrow(1);
      },
      onPanResponderMove: (_, g) => dragPos.setValue(target(g)),
      onPanResponderRelease: (_, g) => h.current.finish(g),
      onPanResponderTerminate: (_, g) => h.current.finish(g),
    })
  ).current;

  const shown = dragging ? dragPos : position;

  useEffect(() => {
    const src = dragging ? dragPos : scrollXJS;
    const conv = dragging ? (v) => v : (v) => v / width;
    const id = src.addListener(({ value }) => engine.current.setTarget(conv(value)));
    engine.current.setTarget(h.current.getPos ? h.current.getPos() : 0);
    return () => src.removeListener(id);
  }, [dragging, width, scrollXJS, dragPos]);

  return (
    <View style={[styles.navWrap, BOTTOM_EXTRA > 0 && { bottom: BOTTOM_EXTRA + 14 }]} pointerEvents="box-none">
      <View
        style={[styles.capsule, depthOn && NAV_DEPTH]}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        <GlassSheen r={40} k={0.7} inset={{ t: 1, r: 1, b: 1, l: 1 }} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.navPill,
            {
              top: Animated.add(
                grow.interpolate({ inputRange: [0, 1], outputRange: [NAV_PADDING, NAV_PADDING - NAV_GROW] }),
                Animated.multiply(squash, 0.5)
              ),
              height: Animated.subtract(
                grow.interpolate({ inputRange: [0, 1], outputRange: [NAV_H, NAV_H + 2 * NAV_GROW] }),
                squash
              ),
              left: Animated.subtract(pillL, grow.interpolate({ inputRange: [0, 1], outputRange: [0, NAV_GROW] })),
              width: Animated.add(pillW, grow.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * NAV_GROW] })),
            },
          ]}
        >
          <GlassSheen r={NAV_H} size={{ w: Math.max(width, 480), h: NAV_H + 2 * NAV_GROW + 3 }} />
        </Animated.View>
        {TABS.map((t, i) => (
          <NavItem
            key={t.key}
            tab={t}
            index={i}
            position={shown}
            unread={unread}
            onPress={() => onSelect(i)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  navWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: Platform.OS === 'ios' ? 30 : 22,
    alignItems: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 40,
    padding: 6,
    gap: 4,
  },
  navPill: {
    position: 'absolute',
    top: NAV_PADDING,
    height: NAV_H,
    borderRadius: NAV_H,
    backgroundColor: 'rgb(87,87,87)',
    overflow: 'hidden',
  },
  navItem: {
    height: NAV_H,
    borderRadius: NAV_H / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: NAV_PAD,
  },
  navIconBox: { width: NAV_ICON, height: NAV_ICON },
  navIconLayer: { position: 'absolute', left: 0, top: 0 },
  navLabel: { color: C.text, fontSize: 13, fontWeight: '700', marginLeft: 8 },
  navBadge: {
    position: 'absolute',
    top: -6,
    right: -9,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.soft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  navBadgeText: { color: '#000', fontSize: 10, fontWeight: '800' },
});
