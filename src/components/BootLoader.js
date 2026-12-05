import React, { useRef, useEffect } from 'react';
import { View, Text, Animated, Image, Easing } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { OCTO_SPRITE, OCTO_SPRITE_RATIO } from '../assets';
import { PULL_GREEN } from './PullScroll';
import { C } from '../theme/colors';

// Indításkori „token keresése” képernyő: pulzáló polip + forgó gyűrű + felirat, hogy látszódjon, mi történik
export function BootLoader({ label }) {
  const rot = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const spin = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }));
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(beat, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    );
    spin.start();
    pulse.start();
    return () => {
      spin.stop();
      pulse.stop();
    };
  }, [rot, beat]);
  const D = 96;
  const R = 44;
  const C2 = 2 * Math.PI * R;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: D, height: D, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          style={{ position: 'absolute', transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}
        >
          <Svg width={D} height={D} viewBox={`0 0 ${D} ${D}`}>
            <Circle cx={D / 2} cy={D / 2} r={R} stroke="rgba(255,255,255,0.1)" strokeWidth={3} fill="none" />
            <Circle
              cx={D / 2}
              cy={D / 2}
              r={R}
              stroke={PULL_GREEN}
              strokeWidth={3}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${C2 * 0.3} ${C2}`}
              transform={`rotate(-90 ${D / 2} ${D / 2})`}
            />
          </Svg>
        </Animated.View>
        <Animated.View style={{ transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }] }}>
          <Image source={OCTO_SPRITE} style={{ width: 52, height: Math.round(52 * OCTO_SPRITE_RATIO) }} resizeMode="contain" />
        </Animated.View>
      </View>
      <Text style={{ color: C.soft, fontSize: 14, marginTop: 18 }}>{label}</Text>
    </View>
  );
}
