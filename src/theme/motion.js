import React from 'react';
import { Animated, Easing } from 'react-native';
import { getLook, isM3 } from './theme';

export const DepthContext = React.createContext({ on: true, set: () => {} });

export const FluidContext = React.createContext({ on: true, set: () => {} });

export let FLUID_ON = true;

// Material 3 mozgás: nincs rugózás, "emphasized" lassulás (cubic-bezier 0.2, 0, 0, 1).
export const M3_EASE = Easing.bezier(0.2, 0, 0, 1);
export const M3_EASE_ACCEL = Easing.bezier(0.3, 0, 0.8, 0.15);
export const M3_DUR = { short: 150, medium: 300, long: 450 };

export const moveTo = (val, cfg) => {
  if (isM3('motion')) {
    return Animated.timing(val, {
      toValue: cfg.toValue,
      duration: cfg.duration || M3_DUR.medium,
      easing: M3_EASE,
      useNativeDriver: !!cfg.useNativeDriver,
    });
  }
  // A rugó akkor áll meg, amikor a mozgás már nem látszik (alap küszöb: 0.001, ez sok felesleges képkockát jelent).
  return FLUID_ON
    ? Animated.spring(val, { restDisplacementThreshold: 0.01, restSpeedThreshold: 0.01, ...cfg })
    : Animated.timing(val, {
        toValue: cfg.toValue,
        duration: getLook().press ? 160 : 90,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: !!cfg.useNativeDriver,
      });
};

export const FLAT_SHADOW = { shadowColor: 'transparent', shadowOpacity: 0, shadowRadius: 0, elevation: 0 };

export const applyFluidFlag = (v) => {
  FLUID_ON = v;
};