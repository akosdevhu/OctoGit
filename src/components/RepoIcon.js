import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ExpoImage } from '../lib/optional';
import { useRepoIcon } from '../storage/repoIcons';
import { sharedStyles } from '../styles/shared';
import { ic } from '../theme/icons';

const LOGO_SCALE = 0.8; // háttér nélküli (átlátszó) logó ekkora részt tölt ki a keretből

// Hova kerüljön a kép a négyzetes kereten belül, hogy a látható része pontosan beleférjen.
function place(look) {
  if (!look) return { left: '0%', top: '0%', width: '100%', height: '100%' };
  const { w, h, x, y, bw, bh, bg } = look;
  const side = Math.max(bw * w, bh * h) / (bg ? 1 : LOGO_SCALE);
  const pct = (v) => `${(v / side) * 100}%`;
  return {
    width: pct(w),
    height: pct(h),
    left: `${50 - (((x + bw / 2) * w) / side) * 100}%`,
    top: `${50 - (((y + bh / 2) * h) / side) * 100}%`,
  };
}

// A repó ikonja; ha nincs (vagy nem tölthető be), a megszokott könyv / lakat.
//   size: a tartalék ikon mérete, imageSize: a képé
//   fill: a kép a cardIcon keretet tölti ki, annak lekerekítésével
export function RepoIcon({ owner, name, isPrivate, size = 18, imageSize = size, fill }) {
  const { uri, look } = useRepoIcon(owner, name, isPrivate);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [uri]);
  if (!uri || bad) {
    const icon = isPrivate ? 'lock-closed-outline' : 'book-outline';
    return <Ionicons name={icon} size={size} color={ic(icon)} />;
  }
  const frame = StyleSheet.flatten(sharedStyles.cardIcon);
  // A keret szegélyén belül vagyunk (pl. üvegtémánál hajszálvékony perem), ezért a belső sugár ennyivel kisebb.
  const radius = fill
    ? Math.max(0, frame.borderRadius - (frame.borderWidth || 0))
    : Math.round((imageSize * frame.borderRadius) / frame.width);
  const box = fill ? StyleSheet.absoluteFill : { width: imageSize, height: imageSize };
  const spot = place(look);
  // Ha a kép pont a keretet fedi, a sugár magán a képen is rajta van (Androidon a levágás nem mindig elég).
  const exact = spot.width === '100%' && spot.height === '100%';
  const img = [styles.image, spot, exact && { borderRadius: radius }];
  return (
    <View style={[box, styles.clip, { borderRadius: radius }, look && look.bg ? { backgroundColor: look.bg } : null]}>
      {ExpoImage ? (
        <ExpoImage source={{ uri }} style={img} contentFit="contain" cachePolicy="memory" onError={() => setBad(true)} />
      ) : (
        <Image source={{ uri }} style={img} resizeMode="contain" fadeDuration={0} onError={() => setBad(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  image: { position: 'absolute' },
});
