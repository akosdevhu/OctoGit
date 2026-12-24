import React from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { Wallpaper } from './Wallpaper';
import { C } from '../theme/colors';

// A fejléc alatt rögzített sáv (kereső, szűrők, szegmentált pirula): a lista alatta görög el.
// top: a fejléc magassága. onHeight: a sáv magassága, ennyivel kell beljebb kezdeni a listát.
// lift: natív animált érték (0 vagy negatív), ennyivel csúszik feljebb a sáv a fejléc alá.
// A háttér ugyanaz, mint az oldalé; a háttérképet a fejléc magasságával visszatoljuk, hogy ne csússzon el.
export function StickyBar({ top, onHeight, lift, children }) {
  return (
    <Animated.View style={[styles.bar, { top, transform: [{ translateY: lift || 0 }] }]} onLayout={onHeight && ((e) => onHeight(e.nativeEvent.layout.height))}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: C.bg }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { top: -top, transform: [{ translateY: lift ? Animated.multiply(lift, -1) : 0 }] }]}>
          <Wallpaper />
        </Animated.View>
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, zIndex: 12 },
  clip: { overflow: 'hidden' },
});
