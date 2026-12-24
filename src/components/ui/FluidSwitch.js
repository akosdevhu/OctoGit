import { LiquidShine } from '../glass/LiquidShine';
import React, { useRef, useEffect } from 'react';
import { View, Platform, Animated, Easing, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassSheen } from '../glass/GlassSheen';
import { C, GLASS } from '../../theme/colors';
import { CLASSIC_SQ, noBorders, themedStyles, useDepth, partKit } from '../../theme/theme';

const SW_W = 62;

// A magasság egyezik a térhatású gombokéval (pl. a repószerkesztés Mentés gombja: 36).
const SW_H = 36;

const SW_PAD = 4;

const SW_D = SW_H - 2 * SW_PAD;

const SW_TRAVEL = SW_W - 2 * SW_PAD - SW_D;

const SW_THUMB_R = CLASSIC_SQ - SW_PAD;

// Rugózás nélküli mozgás: egyenletesen lelassuló átmenet, túllövés nélkül.
const EASE = Easing.out(Easing.cubic);

// Nyomásra ennyi képponttal nő a gomb átmérője (a közepe körül, minden irányba egyformán).
const GROW = 4;

// Pipa / X vonalvastagsága.
const MARK_T = 2.6;

// Kikapcsolva szürke, bekapcsolva a navbar kijelölésének színe (C.accent).
export function FluidSwitch(props) {
  return <ClassicSwitch {...props} />;
}

function ClassicSwitch({ value, onValueChange, disabled }) {
  const depthOn = useDepth('switch');
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const cur = useRef(value ? 1 : 0);
  const target = useRef(value ? 1 : 0);
  const h = useRef({});
  h.current = { value, onValueChange, disabled };

  useEffect(() => {
    const id = pos.addListener(({ value: v }) => {
      cur.current = v;
    });
    return () => pos.removeListener(id);
  }, [pos]);

  const slideTo = (to) => {
    target.current = to;
    // Az út hosszával arányos, de rövid idő: gyors és egyenletes.
    const dist = Math.abs(to - cur.current);
    Animated.timing(pos, {
      toValue: to,
      duration: Math.max(90, Math.round(170 * dist)),
      easing: EASE,
      useNativeDriver: true,
    }).start();
  };
  const grow = (to) =>
    Animated.timing(press, { toValue: to, duration: 110, easing: EASE, useNativeDriver: false }).start();

  useEffect(() => {
    const to = value ? 1 : 0;
    if (target.current !== to) slideTo(to);
  }, [value]);

  // Csak koppintással vált (húzással nem): a Pressable görgetéskor magától megszakítja a nyomást.
  const onPress = () => {
    const c = h.current;
    if (c.disabled) return;
    slideTo(c.value ? 0 : 1);
    c.onValueChange && c.onValueChange(!c.value);
  };

  const clamped = pos.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  const inverse = pos.interpolate({ inputRange: [0, 1], outputRange: [1, 0], extrapolate: 'clamp' });
  const ON = C.accent;
  // A gomb tényleges méretét animáljuk (nem skálázzuk), így a sarok-rádiusz végig pontosan a pályához igazodik:
  // rádiusz = pálya rádiusza - a gomb és a pálya közti rés.
  const size = press.interpolate({ inputRange: [0, 1], outputRange: [SW_D, SW_D + GROW] });
  const radius = press.interpolate({ inputRange: [0, 1], outputRange: [SW_THUMB_R, SW_THUMB_R + GROW / 2] });
  return (
    <Pressable
      hitSlop={8}
      disabled={disabled}
      onPressIn={() => grow(1)}
      onPressOut={() => grow(0)}
      onPress={onPress}
      style={{ width: SW_W, height: SW_H, opacity: disabled ? 0.4 : 1 }}
    >
      <View style={[styles.swTrack, { backgroundColor: C.gray, borderColor: C.grayHi }, noBorders() && { borderWidth: 0 }]} />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swTrack,
          { backgroundColor: ON, borderColor: ON, opacity: clamped },
          depthOn && Platform.OS === 'ios' && { shadowColor: ON, shadowOpacity: 0.55, shadowRadius: 9, shadowOffset: { width: 0, height: 0 } },
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.swThumbSlot,
          { transform: [{ translateX: pos.interpolate({ inputRange: [0, 1], outputRange: [0, SW_TRAVEL], extrapolate: 'clamp' }) }] },
        ]}
      >
        <Animated.View
          style={[styles.swThumb, depthOn && GLASS, { width: size, height: size, borderRadius: radius }]}
        >
          <GlassSheen r={SW_THUMB_R} k={0.6} part="switch" />
          {partKit('switch') === 'liquidglass' && <LiquidShine r={SW_THUMB_R} />}
          <Animated.View style={[styles.swMark, { opacity: clamped }]}>
            <View style={[styles.swCheck, { borderColor: ON }]} />
          </Animated.View>
          <Animated.View style={[styles.swMark, { opacity: inverse }]}>
            <View style={[styles.swBar, { backgroundColor: C.muted, transform: [{ rotate: '45deg' }] }]} />
            <View style={[styles.swBar, { backgroundColor: C.muted, transform: [{ rotate: '-45deg' }] }]} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  swTrack: { position: 'absolute', left: 0, top: 0, width: SW_W, height: SW_H, borderRadius: CLASSIC_SQ, borderWidth: 1 },
  // Fix méretű keret a gombnak (csak ez mozog); a gomb ebben középen nő, ezért a növekedés szimmetrikus.
  swThumbSlot: { position: 'absolute', left: SW_PAD, top: SW_PAD, width: SW_D, height: SW_D, alignItems: 'center', justifyContent: 'center' },
  swThumb: { backgroundColor: C.thumb, alignItems: 'center', justifyContent: 'center' },
  swMark: { position: 'absolute', width: 16, height: 16, alignItems: 'center', justifyContent: 'center' },
  // Pipa: egy L alakú keret (jobb + alsó él), elforgatva.
  swCheck: { width: 6, height: 11, borderRightWidth: MARK_T, borderBottomWidth: MARK_T, borderRadius: 1, transform: [{ rotate: '45deg' }], marginTop: -2 },
  swBar: { position: 'absolute', width: 14, height: MARK_T, borderRadius: MARK_T / 2 },
}), { keepBorders: true });