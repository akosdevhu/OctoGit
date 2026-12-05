import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { demoHue, hslHex, isDemoImg } from './DemoBanner';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';

export function GhAvatar({ uri, login, size, square, style }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [uri]);
  const box = { width: size, height: size, borderRadius: square ? Math.round(size * 0.22) : size / 2 };
  if (!uri || bad || isDemoImg(uri)) {
    const demo = isDemoImg(uri);
    return (
      <View style={[styles.ghAvatarFallback, box, demo && { backgroundColor: hslHex(demoHue(login), 45, 32) }, style]}>
        <Text style={[sharedStyles.ownerAvatarText, demo && { color: '#ffffff', fontSize: Math.max(11, Math.round(size * 0.42)) }]}>
          {String(login || '?')[0].toUpperCase()}
        </Text>
      </View>
    );
  }
  return <Image source={{ uri }} style={[styles.ghAvatar, box, style]} onError={() => setBad(true)} />;
}

const styles = StyleSheet.create({
  ghAvatar: { backgroundColor: C.gray },
  ghAvatarFallback: { backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
});
