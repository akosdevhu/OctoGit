import React, { useRef, useEffect } from 'react';
import { StyleSheet, Pressable, Animated } from 'react-native';
import { borderInset, GlassSheen } from '../glass/GlassSheen';
import { C } from '../../theme/colors';
import { DepthContext, FLAT_SHADOW, moveTo } from '../../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_SCALE = 0.95;

const PRESS_DELAY = 110;

export function Btn({ style, onPress, onPressIn, onPressOut, activeOpacity, children, ...rest }) {
  const scale = useRef(new Animated.Value(1)).current;
  const timer = useRef(null);
  const shown = useRef(false);
  const wasShown = useRef(false);
  const to = (v) =>
    moveTo(scale, { toValue: v, useNativeDriver: true, speed: 60, bounciness: 0 }).start();
  useEffect(() => () => clearTimeout(timer.current), []);
  const depthOn = React.useContext(DepthContext).on;
  const flat = StyleSheet.flatten(style) || {};
  const glass = depthOn && (flat.backgroundColor === C.btn || flat.backgroundColor === C.btnHi);
  return (
    <AnimatedPressable
      {...rest}
      style={[style, !depthOn && FLAT_SHADOW, { transform: [{ scale }] }]}
      onPressIn={(e) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          shown.current = true;
          to(PRESS_SCALE);
        }, PRESS_DELAY);
        onPressIn && onPressIn(e);
      }}
      onPressOut={(e) => {
        clearTimeout(timer.current);
        wasShown.current = shown.current;
        if (shown.current) to(1);
        shown.current = false;
        onPressOut && onPressOut(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (!wasShown.current) {
                Animated.sequence([
                  Animated.timing(scale, { toValue: PRESS_SCALE, duration: 80, useNativeDriver: true }),
                  Animated.delay(60),
                  Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true }),
                ]).start();
              }
              wasShown.current = false;
              onPress(e);
            }
          : undefined
      }
    >
      {children}
      {glass && <GlassSheen r={typeof flat.borderRadius === 'number' ? flat.borderRadius : 0} inset={borderInset(flat)} />}
    </AnimatedPressable>
  );
}
