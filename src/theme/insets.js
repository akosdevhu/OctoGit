import React from 'react';
import { StatusBar, Platform } from 'react-native';
import { SafeAreaLib } from '../lib/optional';

const BUTTON_NAV_MIN = 32;

export let BOTTOM_EXTRA = 0;

export const BottomExtraContext = React.createContext(0);

export const TOP_INSET = Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 44;

export const HeaderInsetContext = React.createContext(0);

export const useInsets = SafeAreaLib && SafeAreaLib.useSafeAreaInsets ? SafeAreaLib.useSafeAreaInsets : () => null;

export function InsetBridge({ children }) {
  const insets = useInsets();
  const b = insets ? insets.bottom : 0;
  const extra = Platform.OS === 'android' && b >= BUTTON_NAV_MIN ? Math.round(b) : 0;
  BOTTOM_EXTRA = extra;
  return <BottomExtraContext.Provider value={extra}>{children}</BottomExtraContext.Provider>;
}
