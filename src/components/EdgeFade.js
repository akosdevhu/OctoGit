import React from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Wallpaper } from './Wallpaper';
import { C } from '../theme/colors';

// Lágy átmenet a fejléc / rögzített sáv alsó szélén: a görgetett tartalom beleolvad a háttérbe.
// Sima színátmenet háttérképnél foltot hagyna, ezért magát a hátteret rajzoljuk ki egyre magasabb,
// egymásra fektetett rétegekben. Így felül teljesen takar, lefelé elfogy, és nincsenek illesztési csíkok.
const HEIGHT = 30;
const STEPS = 12;

// Az i. sávban kívánt takarás (0 = legfelső), lágy (smoothstep) lefutással.
const cover = (i) => {
  if (i >= STEPS) return 0;
  const x = 1 - (i + 0.5) / STEPS;
  return x * x * (3 - 2 * x);
};
// Az egyes rétegek átlátszósága úgy, hogy együtt pont a fenti takarást adják.
const ALPHAS = Array.from({ length: STEPS }, (_, i) => 1 - (1 - cover(i)) / (1 - cover(i + 1)));

// top: az átmenet teteje a képernyőn. opacity: a görgetéssel úszik be, a lista tetején nem takar semmit.
// lift: animált érték, ennyivel csúszik feljebb (ha a fölötte lévő sáv összehúzódik).
export const EdgeFade = React.memo(function EdgeFade({ top, opacity, lift }) {
  const up = lift ? Animated.multiply(lift, -1) : 0;
  return (
    <Animated.View pointerEvents="none" style={[styles.box, { top, opacity, transform: [{ translateY: up }] }]}>
      {ALPHAS.map((a, i) => (
        <View key={i} style={[styles.layer, { height: (HEIGHT * (i + 1)) / STEPS, opacity: a, backgroundColor: C.bg }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { top: -top, transform: [{ translateY: lift || 0 }] }]}>
            <Wallpaper />
          </Animated.View>
        </View>
      ))}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, right: 0, height: HEIGHT },
  layer: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
});
