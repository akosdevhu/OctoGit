import React from 'react';
import { Animated, StyleSheet } from 'react-native';

// A fejléc alatt rögzített sáv (kereső, szűrők, szegmentált pirula). Nincs saját háttere:
// a lista a vezérlők mögött görög el, és közöttük is látszik.
// top: a fejléc magassága. onHeight: a sáv magassága, ennyivel kell beljebb kezdeni a listát.
// lift: natív animált érték (0 vagy negatív), ennyivel csúszik feljebb a sáv a fejléc alá.
export function StickyBar({ top, onHeight, lift, children }) {
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.bar, { top, transform: [{ translateY: lift || 0 }] }]}
      onLayout={onHeight && ((e) => onHeight(e.nativeEvent.layout.height))}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, zIndex: 12 },
});
