import React, { useRef, useLayoutEffect } from 'react';
import { Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { partKit } from '../../theme/theme';

// Melyik menü van nyitva (a lista soraiban lévő ⋯ gombok innen tudják meg).
export const OpenMenuContext = React.createContext(null);

// Nyitott menünél az X mindig világos, a gomb eredeti ikonszínétől függetlenül.
const X_COLOR = '#ffffff';

// Menünyitó gomb ikonja: Liquid Glass módban, amíg a menü nyitva van, X látszik (befordulva).
//   Hogy melyik ikon látszik, azt sima props dönti el, nem animált átlátszóság, így nem ragadhat az eredeti ikonon.
//   Az animáció csak a befordulás, JS meghajtóval, hogy egy újrarajzolás ne állíthassa vissza.
export function MorphIcon({ name, open, size, color }) {
  const on = !!open && partKit('dialog') === 'liquidglass';
  const p = useRef(new Animated.Value(1)).current;
  const prev = useRef(on);
  useLayoutEffect(() => {
    if (prev.current === on) return;
    prev.current = on;
    p.setValue(0);
    Animated.timing(p, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [on, p]);

  // A plusz 45, a három pötty 90 fokot fordul.
  const from = name === 'add' ? '-45deg' : '-90deg';
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
        transform: [{ rotate: p.interpolate({ inputRange: [0, 1], outputRange: [from, '0deg'] }) }],
      }}
    >
      <Ionicons name={on ? 'close' : name} size={size} color={on ? X_COLOR : color} />
    </Animated.View>
  );
}
