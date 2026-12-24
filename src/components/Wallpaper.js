import React from 'react';
import { View, Image, StyleSheet, Dimensions } from 'react-native';
import { useWallpaper } from '../storage/wallpaper';
import { C } from '../theme/colors';

// Az oldalak hátterébe, ELSŐ gyerekként. A kép mindig a teljes képernyőhöz igazodik (bal felső sarok),
// ezért az oldalakon és a fejlécben pontosan ugyanott látszik, billentyűzetnél sem ugrik el.
export function Wallpaper() {
  const { uri, dim } = useWallpaper();
  if (!uri) return null;
  const { width, height } = Dimensions.get('screen');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, { backgroundColor: C.bg }]}>
      <Image source={{ uri }} style={[styles.image, { width, height }]} resizeMode="cover" fadeDuration={0} />
      {/* A téma háttérszínével sötétítve, hogy a szöveg olvasható maradjon. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg, opacity: dim }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  image: { position: 'absolute', top: 0, left: 0 },
});
