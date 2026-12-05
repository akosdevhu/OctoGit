import React from 'react';
import { Animated, Easing } from 'react-native';

export const DepthContext = React.createContext({ on: true, set: () => {} });

export const FluidContext = React.createContext({ on: true, set: () => {} });

export let FLUID_ON = true;

export const moveTo = (val, cfg) =>
  FLUID_ON
    ? Animated.spring(val, cfg)
    : Animated.timing(val, {
        toValue: cfg.toValue,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: !!cfg.useNativeDriver,
      });

export const FLAT_SHADOW = { shadowOpacity: 0, shadowRadius: 0, elevation: 0 };

export const applyFluidFlag = (v) => {
  FLUID_ON = v;
};
