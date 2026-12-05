import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator, Image } from 'react-native';
import { C } from '../theme/colors';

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
    <View style={styles.fileImgBox}>
      {ratio ? (
        <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', aspectRatio: ratio }} />
      ) : (
        <ActivityIndicator color={C.muted} style={{ margin: 24 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fileImgBox: { backgroundColor: C.card, borderRadius: 14, padding: 8, overflow: 'hidden' },
});
