import React, { useState, useRef, useEffect, useMemo } from 'react';
import { View, Text, Platform, Pressable, Animated, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSheen } from '../components/glass/GlassSheen';
import { LiquidShine } from '../components/glass/LiquidShine';
import { useGlassOff, AMOLED } from '../storage/glassOff';
import { CUR_LANG, tr } from '../i18n/index';
import { GlassLib, PaperLib } from '../lib/optional';
import { C } from '../theme/colors';
import { BOTTOM_EXTRA } from '../theme/insets';
import { FLUID_ON } from '../theme/motion';
import { isM3, partKit, themedStyles, useDepth } from '../theme/theme';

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

// A sáv függőleges helye fix marad, a billentyűzettől függetlenül (a sáv végig látható, a billentyűzet csak eltakarja):
//  - az első méréskor kiszámolt `top` értékhez kötjük (nem az alsó margóhoz), így az ablak átméretezése nem mozgatja;
//  - az alsó margó értékét (ami a rendszersáv magasságából jön, és billentyűzetnél változhat) az első értéken rögzítjük;
//  - újramérni csak a szélesség változásakor kell (forgatás, összecsukás), a magasság változása billentyűzettől is jöhet.
function useFixedBottom(bottom, width) {
  const [top, setTop] = useState(null);
  const lock = useRef({ w: width, b: bottom });
  if (lock.current.w !== width) lock.current = { w: width, b: bottom };
  useEffect(() => {
    setTop(null);
  }, [width]);
  const onLayout = (e) => {
    if (top !== null) return;
    const { y, height } = e.nativeEvent.layout;
    if (height > 0) setTop(Math.round(y));
  };
  return {
    onLayout,
    style: top === null ? { bottom: lock.current.b } : { top, bottom: undefined },
    touch: 'box-none',
  };
}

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
            <Ionicons name={tab.iconActive} size={NAV_ICON} color={C.accent} />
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
          style={[styles.navLabel, { width: lwOf(tab), opacity: labelOpacity, color: C.accent }]}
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

export function makePillEngine(pillL, pillW, squash, p0, geoFn, hooks) {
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
    // Alapértékek: klasszikus sáv. A hooks.spring ettől eltérő (lágyabb) rugózást adhat.
    const { kF = 380, cF = 26, kS = 150, cS = 10 } = (hooks && hooks.spring) || {};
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
      if (hooks) hooks.rest(t.l);
      return;
    }
    pillL.setValue(st.lx);
    pillW.setValue(st.rx - st.lx);
    squash.setValue(clamp(((st.rx - st.lx) - t.w) * 0.16, -3, 5));
    st.raf = requestAnimationFrame(step);
  };
  const kick = () => {
    if (!st.raf) {
      if (hooks && Math.abs(edgesAt(st.tp).l - st.lx) > 0.5) hooks.move();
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

const NAV_GROW = 4;const NAV_DEPTH = {
  shadowColor: '#000',
  shadowOpacity: 0.65,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 5 },
  elevation: 10,
};

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function ClassicNav({ position, onSelect, unread, getPos, onScrubEnd, pager, width }) {
  const fixed = useFixedBottom(BOTTOM_EXTRA > 0 ? BOTTOM_EXTRA + 14 : Platform.OS === 'ios' ? 30 : 22, width);
  const depthOn = useDepth('nav');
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

  // Húzás közben az ujj pozícióját követi a pirula, egyébként a lapozó váltásairól kap eseményt (célként, képkockánként nem).
  useEffect(() => {
    if (dragging) {
      const id = dragPos.addListener(({ value }) => engine.current.setTarget(value));
      engine.current.setTarget(h.current.getPos ? h.current.getPos() : 0);
      return () => dragPos.removeListener(id);
    }
    const unsub = pager.subscribe((i) => engine.current.setTarget(i));
    engine.current.setTarget(pager.get());
    return unsub;
  }, [dragging, pager, dragPos]);

  return (
    <View style={[styles.navWrap, fixed.style]} onLayout={fixed.onLayout} pointerEvents={fixed.touch}>
      <View
        style={[styles.capsule, depthOn && NAV_DEPTH]}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        <GlassSheen r={40} k={0.7} part="nav" inset={{ t: 1, r: 1, b: 1, l: 1 }} span={{ w: Math.max(width, 480) }} />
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
          <GlassSheen r={NAV_H} part="nav" size={{ w: Math.max(width, 480), h: NAV_H + 2 * NAV_GROW + 3, rest: NAV_H }} />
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

// Material 3 kitnél: Paper navigációs sáv (teljes szélességű, tonális felület, kapszula jelölő
// az aktív ikon mögött, M3 mozgás). A lapozó pozícióját követi, így húzásra is vált.
function PaperNav({ onSelect, unread, getPos, pager, width }) {
  const fixed = useFixedBottom((BOTTOM_EXTRA > 0 ? BOTTOM_EXTRA : 0) + (Platform.OS === 'ios' ? 30 : 24), width);
  const Bar = PaperLib.BottomNavigation.Bar;
  const [index, setIndex] = useState(() => clamp(Math.round(getPos ? getPos() : 0), 0, TABS.length - 1));
  useEffect(() => {
    setIndex(clamp(Math.round(pager.get()), 0, TABS.length - 1));
    return pager.subscribe((i) => setIndex((p) => (p === i ? p : clamp(i, 0, TABS.length - 1))));
  }, [pager]);
  const routes = useMemo(
    () =>
      TABS.map((t) => ({
        key: t.key,
        title: tr(t.label),
        focusedIcon: t.iconActive,
        unfocusedIcon: t.icon,
        badge: t.key === 'inbox' && unread > 0 ? unread : false,
      })),
    [unread, CUR_LANG]
  );
  // A sáv lekerekítése a kijelölő pirulához igazodik (koncentrikus ívek): a pirula 64x32-es (r = 16), és mindenhol
  // GAP távolságra van a sáv szélétől, ezért a sáv sugara = 16 + GAP. Az első/utolsó elem pirulájának oldalsó
  // távolságát a belső oldalsó margó (padX) hozza ki pontosan GAP-re, így az ív minden irányban párhuzamos a kijelöléssel.
  const OUT_W = 64;
  const OUT_H = 32;
  const GAP = 12;
  const barR = OUT_H / 2 + GAP;
  const barH = 2 * GAP + OUT_H + 4 + 16; // pirula + 4 dp + címke (16) + alsó GAP
  const barW = Math.max(0, (width || 0) - 32);
  const nTabs = TABS.length;
  const padX = barW > 0 ? Math.max(0, (GAP - (barW / nTabs - OUT_W) / 2) / (1 - 1 / nTabs)) : 0;
  // Lebegő sáv: oldalt és alul hézag, lekerekített, tonális, árnyékolt felület (nem tapad a képernyő aljához).
  return (
    <View
      pointerEvents={fixed.touch}
      onLayout={fixed.onLayout}
      style={[styles.floatWrap, fixed.style]}
    >
      <View style={[styles.floatShadow, { borderRadius: barR }]}>
        <View style={[styles.floatClip, { borderRadius: barR }]}>
          <Bar
            navigationState={{ index, routes }}
            onTabPress={({ route }) => onSelect(TABS.findIndex((t) => t.key === route.key))}
            renderIcon={({ route, focused, color }) => (
              <Ionicons name={focused ? route.focusedIcon : route.unfocusedIcon} size={24} color={color} />
            )}
            getLabelText={({ route }) => route.title}
            keyboardHidesNavigationBar={false}
            safeAreaInsets={{ bottom: 0, left: padX, right: padX }}
            style={{ backgroundColor: 'transparent', height: barH }}
          />
        </View>
      </View>
    </View>
  );
}

// Liquid Glass sáv: a modul üvegnézete a háttér, a jelölő és a gombok sima React Native elemek rajta.
// A valódi fénytöréshez Android 13+ kell, alatta a klasszikus sáv marad.
const GLASS_OK = Platform.OS === 'android' && Platform.Version >= 33 && !!(GlassLib && GlassLib.AndroidGlassView);

function GlassNav({ onSelect, unread, getPos, onScrubEnd, pager, width }) {
  const fixed = useFixedBottom((BOTTOM_EXTRA > 0 ? BOTTOM_EXTRA : 0) + 24, width);
  const Glass = GlassLib.AndroidGlassView;
  const off = useGlassOff();
  const [index, setIndex] = useState(() => clamp(Math.round(getPos ? getPos() : 0), 0, TABS.length - 1));
  useEffect(() => {
    setIndex(clamp(Math.round(pager.get()), 0, TABS.length - 1));
    return pager.subscribe((i) => setIndex(clamp(Math.round(i), 0, TABS.length - 1)));
  }, [pager]);
  const tabW = Math.max(0, (width - 32 - 8) / TABS.length);
  // Koppintásnál a két szél natív rugón jár (UI szál): a lapváltás renderelése alatt sem akad.
  // edgeL / edgeR: a bal és jobb szél helye px-ben (nyugalomban mindkettő index * tabW).
  const start = (getPos ? getPos() : 0) * tabW;
  const edgeL = useRef(new Animated.Value(start)).current;
  const edgeR = useRef(new Animated.Value(start)).current;
  const grow = useRef(new Animated.Value(0)).current; // 0 = nyugalom, 1 = lenyomva
  const target = useRef(null);
  const dragging = useRef(false);
  const h = useRef({});
  const hold = (on) => Animated.timing(grow, { toValue: on ? 1 : 0, duration: 140, useNativeDriver: true }).start();
  const spring = (v, toValue, stiffness, damping) =>
    Animated.spring(v, { toValue, stiffness, damping, mass: 1, restDisplacementThreshold: 0.25, restSpeedThreshold: 3, useNativeDriver: true }).start();
  const jump = (i) => {
    target.current = i;
    edgeL.setValue(i * tabW);
    edgeR.setValue(i * tabW);
  };
  const go = (i) => {
    if (target.current === i) return; // ugyanarra a célra nem indítjuk újra (megtörné a lendületet)
    if (!FLUID_ON) return jump(i);
    const right = i >= (target.current ?? getPos());
    target.current = i;
    // Az elöl haladó szél feszesebb (380), a hátsó lazább (150): ugyanaz, mint a rugómotorban.
    spring(edgeL, i * tabW, right ? 150 : 380, right ? 15 : 29);
    spring(edgeR, i * tabW, right ? 380 : 150, right ? 29 : 15);
  };
  // Húzás közben a meglévő rugómotor hajtja ugyanezt a két értéket (ilyenkor nem rajzolódik lap).
  const pillL = useRef(new Animated.Value(0)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const geo = useRef({ left: [], full: [] });
  geo.current = { left: TABS.map((_, i) => i * tabW), full: TABS.map(() => tabW) };
  const engine = useRef(null);
  if (!engine.current) {
    engine.current = makePillEngine(pillL, pillW, squash, 0, () => geo.current, {
      spring: { kF: 380, cF: 29, kS: 150, cS: 15 },
      move: () => {},
      rest: () => {},
    });
  }
  h.current = { tabW, getPos, onScrubEnd, go, hold };
  useEffect(() => {
    let l = 0;
    const a = pillL.addListener(({ value }) => (l = value));
    const b = pillW.addListener(({ value }) => {
      if (!dragging.current) return;
      edgeL.setValue(l);
      edgeR.setValue(l + value - h.current.tabW);
    });
    return () => {
      pillL.removeListener(a);
      pillW.removeListener(b);
      engine.current.stop();
    };
  }, []);
  useEffect(() => jump(clamp(Math.round(pager.get()), 0, TABS.length - 1)), [tabW]);
  useEffect(
    () =>
      pager.subscribe((i) => {
        if (!dragging.current) h.current.go(clamp(Math.round(i), 0, TABS.length - 1));
      }),
    [pager]
  );
  const pan = useRef(null);
  if (!pan.current) {
    let from = 0;
    let dx0 = 0;
    const at = (g) => clamp(from + (g.dx - dx0) / (h.current.tabW || 1), 0, TABS.length - 1);
    const end = (g) => {
      const tab = Math.round(at(g));
      engine.current.stop();
      dragging.current = false;
      target.current = null;
      h.current.hold(false);
      h.current.go(tab);
      setIndex(tab);
      h.current.onScrubEnd(tab);
    };
    const wants = (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy);
    pan.current = PanResponder.create({
      onMoveShouldSetPanResponder: wants,
      onMoveShouldSetPanResponderCapture: wants,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        from = h.current.getPos();
        dx0 = g.dx;
        engine.current.jump(from);
        dragging.current = true;
        h.current.hold(true);
      },
      onPanResponderMove: (_, g) => {
        const p = at(g);
        engine.current.setTarget(p);
        setIndex(Math.round(p));
      },
      onPanResponderRelease: (_, g) => end(g),
      onPanResponderTerminate: (_, g) => end(g),
    });
  }
  // A jelölő alakja két egymásba vágott kapszula metszete: csak eltolás és arányos méretezés kell,
  // ezért natívan fut, és a lekerekített végek nem torzulnak.
  const H = 74; // lenyomott magasság
  const M = Math.max(1, tabW * 6);
  const v = useMemo(() => {
    const d = Animated.subtract(edgeR, edgeL);
    const sq = d.interpolate({ inputRange: [-18.75, 31.25], outputRange: [-3, 5], extrapolate: 'clamp' });
    const g18 = Animated.multiply(grow, 18);
    const vw = Animated.add(d.interpolate({ inputRange: [34 - tabW, 500], outputRange: [34, 500 + tabW], extrapolateLeft: 'clamp' }), g18);
    const height = Animated.subtract(Animated.add(g18, 56), sq);
    const scale = Animated.divide(height, H);
    const inv = Animated.divide(H, height);
    const w = Animated.multiply(vw, inv); // szélesség a méretezés előtt
    const cx = Animated.add(Animated.multiply(Animated.add(edgeL, edgeR), 0.5), tabW / 2);
    const tx = Animated.add(
      Animated.subtract(cx, Animated.multiply(vw, 0.5)),
      Animated.add(Animated.multiply(scale, M / 2), -M / 2)
    );
    return {
      a: [{ translateX: tx }, { scale }],
      b: [{ translateX: Animated.add(w, -M) }],
      c: [{ translateX: Animated.subtract(M, w) }],
      d: [{ scale: inv }],
      e: [{ translateX: Animated.multiply(tx, -1) }],
    };
  }, [tabW]);
  // A kijelölő alatti fehér ikon és felirat eltűnik, különben átütne a zöld mögül. A jelölő közepéhez kötött,
  // így húzás és koppintás közben is követi, és a jelölőn kívüli gombok fehérek maradnak.
  const baseOpacity = useMemo(() => {
    const w = Math.max(1, tabW);
    const center = Animated.multiply(Animated.add(edgeL, edgeR), 0.5);
    return TABS.map((_, i) =>
      center.interpolate({
        inputRange: [(i - 0.6) * w, (i - 0.15) * w, (i + 0.15) * w, (i + 0.6) * w],
        outputRange: [1, 0, 0, 1],
        extrapolate: 'clamp',
      })
    );
  }, [tabW]);
  const box = { position: 'absolute', left: 0, top: 0, width: M, height: H };
  const shape = [box, { borderRadius: H / 2, overflow: 'hidden' }];
  const content = (t, icon, color) => (
    <>
      <View>
        <Ionicons name={icon} size={22} color={color} />
        {t.key === 'inbox' && unread > 0 && (
          <View style={styles.navBadge}>
            <Text style={styles.navBadgeText}>{unread > 99 ? '99+' : unread}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.glassLabel, { color }]} numberOfLines={1}>{tr(t.label)}</Text>
    </>
  );
  return (
    <View style={[styles.floatWrap, fixed.style]} onLayout={fixed.onLayout} pointerEvents={fixed.touch}>
      {/* Külön nézetben, különben a natív üveg a fényperem fölé rajzolódik. */}
      <View pointerEvents="none" collapsable={false} style={styles.glassBg}>
        {/* Színezés és színtelítés-erősítés nélkül, mint a fejléc üvege: nem kap zöldes árnyalatot. */}
        {off ? (
          <View style={[styles.glassBg, { borderRadius: 32, backgroundColor: AMOLED }]} />
        ) : (
          <Glass
            backdropSource="screen"
            theme="dark"
            tintColor="transparent"
            fallbackColor="transparent"
            blurRadius={4}
            uniforms={{ saturation: 1 }}
            cornerRadius={32}
            style={styles.glassBg}
          />
        )}
      </View>
      <LiquidShine r={32} />
      {/* A gombok nem az üveg gyerekei, hanem fölötte lévő testvérréteg (magasabb elevation). */}
      {/* A jelölő sima áttetsző rétege. */}
      <Animated.View pointerEvents="none" style={[shape, styles.glassPill, { transform: v.a }]}>
        <Animated.View style={[shape, styles.glassMoving, { transform: v.b }]}>
          <Animated.View style={[box, styles.glassRim, { left: -1, top: -1, transform: v.c }]} />
        </Animated.View>
      </Animated.View>
      <View style={styles.glassBar} collapsable={false} {...pan.current.panHandlers}
        onTouchStart={() => hold(true)}
        onTouchEnd={() => hold(false)}
        onTouchCancel={() => hold(false)}
      >
        {TABS.map((t, i) => (
          <Pressable
            key={t.key}
            style={styles.glassItem}
            onPress={() => {
              go(i); // a jelölő azonnal indul
              requestAnimationFrame(() => onSelect(i));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === index }}
          >
            <Animated.View style={[styles.glassContent, { opacity: baseOpacity[i] }]}>{content(t, t.icon, C.text)}</Animated.View>
          </Pressable>
        ))}
      </View>
      {/* Zöld másolat a jelölő alakjára vágva: az ikonnak csak az a része zöld, amit a jelölő már elért. */}
      <Animated.View pointerEvents="none" style={[shape, styles.glassTop, { transform: v.a }]}>
        <Animated.View style={[shape, { transform: v.b }]}>
          <Animated.View style={[box, { transform: v.c }]}>
            <Animated.View style={[box, { transform: v.d }]}>
              <Animated.View style={{ position: 'absolute', left: 0, top: 9, width: tabW * TABS.length, height: 56, flexDirection: 'row', transform: v.e }}>
                {TABS.map((t) => (
                  <View key={t.key} style={styles.glassItem}>
                    {content(t, t.iconActive, C.accent)}
                  </View>
                ))}
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

export function CapsuleNav(props) {
  if (GLASS_OK && partKit('nav') === 'liquidglass') return <GlassNav {...props} />;
  return isM3('nav') && PaperLib && PaperLib.BottomNavigation && PaperLib.BottomNavigation.Bar ? <PaperNav {...props} /> : <ClassicNav {...props} />;
}

const styles = themedStyles(() => ({
  glassBg: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  glassBar: { flexDirection: 'row', height: 64, padding: 4, zIndex: 1, elevation: 12 },
  glassPill: { left: 4, top: -5, zIndex: 1, elevation: 8 },
  glassRim: { borderRadius: 37, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', borderTopColor: 'rgba(255,255,255,0.14)' },
  glassMoving: { borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.09)' },
  glassItem: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  glassTop: { left: 4, top: -5, zIndex: 2, elevation: 13 },
  glassContent: { alignItems: 'center', gap: 2 },
  glassLabel: { color: C.text, fontSize: 11, fontWeight: '600' },
  floatWrap: { position: 'absolute', left: 16, right: 16 },
  floatShadow: {
    borderRadius: 28,
    backgroundColor: C.card,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  floatClip: { borderRadius: 28, overflow: 'hidden' },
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
    backgroundColor: C.bg,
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
}));