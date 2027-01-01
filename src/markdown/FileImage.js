import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, Image } from 'react-native';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';
import { GlassCard } from '../components/glass/GlassCard';

export function FileImage({ uri }) {
  const [ratio, setRatio] = useState(null);
  useEffect(() => {
    let alive = true;
    Image.getSize(uri, (w, h) => alive && w && h && setRatio(w / h), () => {});
    return () => {
      alive = false;
    };
  }, [uri]);
  return (
    <GlassCard as={View} style={styles.fileImgBox}>
      {ratio ? (
        <Image source={{ uri }} resizeMode="contain" resizeMethod="resize" style={{ width: '100%', aspectRatio: ratio }} />
      ) : (
        <ActivityIndicator color={C.muted} style={{ margin: 24 }} />
      )}
    </GlassCard>
  );
}

const styles = themedStyles(() => ({
  fileImgBox: { backgroundColor: C.card, borderRadius: 14, padding: 8, overflow: 'hidden' },
}));
