import React, { useRef, useEffect } from 'react';
import { View, StyleSheet, Platform, Animated, PanResponder } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSheen } from '../glass/GlassSheen';
import { NAV_GREEN } from '../../navigation/CapsuleNav';
import { C, GLASS, SQ } from '../../theme/colors';
import { DepthContext, FLUID_ON, FluidContext, moveTo } from '../../theme/motion';

const SW_W = 58;

const SW_H = 34;

const SW_PAD = 4;

const SW_D = SW_H - 2 * SW_PAD;

const SW_TRAVEL = SW_W - 2 * SW_PAD - SW_D;

const SW_THUMB_R = SQ - SW_PAD;

export function FluidSwitch({ value, onValueChange, disabled }) {
  const depthOn = React.useContext(DepthContext).on;
  const fluidOn = React.useContext(FluidContext).on;
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const cur = useRef(value ? 1 : 0);
  const target = useRef(value ? 1 : 0);
  const drag = useRef({ base: 0, moved: false, t0: 0 });
  const h = useRef({});
  h.current = { value, onValueChange, disabled };

  useEffect(() => {
    const id = pos.addListener(({ value: v }) => {
      cur.current = v;
    });
    return () => pos.removeListener(id);
  }, [pos]);

  const springTo = (to, vx) => {
    target.current = to;
    moveTo(pos, {
      toValue: to,
      velocity: vx || 0,
      stiffness: 260,
      damping: 15,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  };
  const grow = (to) => !FLUID_ON ? undefined : moveTo(press, { toValue: to, stiffness: 420, damping: 22, mass: 0.7, useNativeDriver: true }).start();

  useEffect(() => {
    const to = value ? 1 : 0;
    if (target.current !== to) springTo(to);
  }, [value]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !h.current.disabled,
      onMoveShouldSetPanResponder: () => !h.current.disabled,
      onPanResponderTerminationRequest: () => !drag.current.moved,
      onPanResponderGrant: () => {
        pos.stopAnimation();
        drag.current = { base: cur.current, moved: false, t0: Date.now() };
        grow(1);
      },
      onPanResponderMove: (_, g) => {
        if (!drag.current.moved && Math.abs(g.dx) < 4) return;
        drag.current.moved = true;
        let p = drag.current.base + g.dx / SW_TRAVEL;
        if (p < 0) p *= 0.25;
        else if (p > 1) p = 1 + (p - 1) * 0.25;
        pos.setValue(p);
      },
      onPanResponderRelease: (_, g) => {
        grow(0);
        const c = h.current;
        if (!drag.current.moved) {
          const to = c.value ? 0 : 1;
          springTo(to);
          c.onValueChange && c.onValueChange(!c.value);
          return;
        }
        const projected = cur.current + (g.vx * 90) / SW_TRAVEL;
        const to = projected > 0.5 ? 1 : 0;
        springTo(to, (g.vx * 1000) / SW_TRAVEL);
        if ((to === 1) !== !!c.value) c.onValueChange && c.onValueChange(to === 1);
      },
      onPanResponderTerminate: () => {
        grow(0);
        springTo(h.current.value ? 1 : 0);
      },
    })
  ).current;

  const clamped = pos.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const bump = pos.interpolate({ inputRange: [-0.2, 0, 0.5, 1, 1.2], outputRange: [0, 0, 1, 0, 0], extrapolate: 'clamp' });
  const scaleX = fluidOn
    ? Animated.add(
        press.interpolate({ inputRange: [0, 1], outputRange: [1, 1.17] }),
        bump.interpolate({ inputRange: [0, 1], outputRange: [0, 0.38] })
      )
    : 1;
  const scaleY = fluidOn ? bump.interpolate({ inputRange: [0, 1], outputRange: [1, 0.88] }) : 1;
  return (
    <View
      hitSlop={8}
      style={{ width: SW_W, height: SW_H, opacity: disabled ? 0.4 : 1 }}
      {...pan.panHandlers}
    >
      <View style={[styles.swTrack, { backgroundColor: C.gray, borderColor: C.grayHi }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swTrack,
          { backgroundColor: NAV_GREEN, borderColor: NAV_GREEN, opacity: clamped },
          depthOn && Platform.OS === 'ios' && { shadowColor: NAV_GREEN, shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 0 } },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swThumb,
          depthOn && GLASS,
          {
            transform: [
              { translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, SW_TRAVEL], extrapolate: 'clamp' }) },
              { scaleX },
              { scaleY },
            ],
          },
        ]}
      >
        <GlassSheen r={SW_THUMB_R} k={0.6} />
        <Animated.View style={{ opacity: clamped, transform: [{ scale: clamped.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
          <Ionicons name="checkmark" size={16} color={NAV_GREEN} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  swTrack: { position: 'absolute', left: 0, top: 0, width: SW_W, height: SW_H, borderRadius: SQ, borderWidth: 1 },
  swThumb: { position: 'absolute', left: SW_PAD, top: SW_PAD, width: SW_D, height: SW_D, borderRadius: SW_THUMB_R, backgroundColor: C.text, alignItems: 'center', justifyContent: 'center' },
});
