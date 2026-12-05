import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, PanResponder, Easing } from 'react-native';
import { GlassSheen } from '../glass/GlassSheen';
import { Btn } from './Btn';
import { tr } from '../../i18n/index';
import { makePillEngine } from '../../navigation/CapsuleNav';
import { sharedStyles } from '../../styles/shared';
import { C, GLASS } from '../../theme/colors';
import { DepthContext, FLAT_SHADOW } from '../../theme/motion';

const SEG_PAD = 4;

const SEG_H = 36;

const SEG_GROW = 3;

export const SegmentedPill = React.memo(function SegmentedPill({ options, onChange, onDrag, ctl, getInit }) {
  const depthOn = React.useContext(DepthContext).on;
  const [w, setW] = useState(0);
  const n = options.length;
  const segW = Math.max(0, w - 2 * SEG_PAD) / n;
  const grow = useRef(new Animated.Value(0)).current;
  const animGrow = (to) => Animated.timing(grow, { toValue: to, duration: 140, useNativeDriver: false }).start();
  const pillL = useRef(new Animated.Value(SEG_PAD)).current;
  const pillW = useRef(new Animated.Value(0)).current;
  const squash = useRef(new Animated.Value(0)).current;
  const init = useRef(getInit ? getInit() : 0).current;
  const tp = useRef(new Animated.Value(init)).current;
  const cur = useRef(init);
  const geo = useRef({ left: [], full: [] });
  geo.current = {
    left: options.map((_, i) => SEG_PAD + i * segW),
    full: options.map(() => segW),
  };
  const engine = useRef(null);
  if (!engine.current) engine.current = makePillEngine(pillL, pillW, squash, init, () => geo.current);
  useEffect(() => () => engine.current.stop(), []);
  useEffect(() => {
    const id = tp.addListener(({ value }) => {
      cur.current = value;
      engine.current.setTarget(value);
    });
    return () => tp.removeListener(id);
  }, [tp]);
  useEffect(() => {
    if (segW > 0) engine.current.jump(cur.current);
  }, [segW, n]);
  useEffect(() => {
    tp.setValue(cur.current);
    if (segW > 0) engine.current.jump(cur.current);
  }, [depthOn]);
  useEffect(() => {
    if (!ctl) return;
    ctl.current = {
      follow: (p) => {
        tp.stopAnimation();
        tp.setValue(p);
      },
      goTo: (t) =>
        Animated.timing(tp, { toValue: t, duration: 230, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(),
    };
  }, [ctl, tp]);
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
  return (
    <View style={styles.segWrap}>
      <View
        style={styles.segPill}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        onTouchStart={() => animGrow(1)}
        onTouchEnd={() => animGrow(0)}
        onTouchCancel={() => animGrow(0)}
      >
        {segW > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.segThumb,
              !depthOn && FLAT_SHADOW,
              {
                top: Animated.add(
                  grow.interpolate({ inputRange: [0, 1], outputRange: [SEG_PAD, SEG_PAD - SEG_GROW] }),
                  Animated.multiply(squash, 0.5)
                ),
                height: Animated.subtract(
                  grow.interpolate({ inputRange: [0, 1], outputRange: [SEG_H, SEG_H + 2 * SEG_GROW] }),
                  squash
                ),
                left: Animated.subtract(pillL, grow.interpolate({ inputRange: [0, 1], outputRange: [0, SEG_GROW] })),
                width: Animated.add(pillW, grow.interpolate({ inputRange: [0, 1], outputRange: [0, 2 * SEG_GROW] })),
              },
            ]}
          >
            <GlassSheen r={40} size={{ w: Math.max(w, 480), h: SEG_H + 2 * SEG_GROW + 3 }} />
          </Animated.View>
        )}
        {options.map((o, i) => (
          <Btn key={o.key} style={styles.segItem} onPress={() => onChange(i)} activeOpacity={0.8}>
            <Text numberOfLines={1} style={sharedStyles.segText}>{tr(o.label)}</Text>
            <Animated.View
              key={depthOn ? 'g' : 'f'}
              pointerEvents="none"
              style={[
                styles.segOnLayer,
                { opacity: tp.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' }) },
              ]}
            >
              <Text numberOfLines={1} style={[sharedStyles.segText, styles.segTextOn]}>{tr(o.label)}</Text>
            </Animated.View>
          </Btn>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  segWrap: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 },
  segPill: { flexDirection: 'row', height: 44, borderRadius: 22, backgroundColor: C.gray, padding: 4 },
  segThumb: { position: 'absolute', borderRadius: 40, backgroundColor: C.btnHi, ...GLASS },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', zIndex: 2, elevation: 4 },
  segOnLayer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  segTextOn: { color: C.text },
});
