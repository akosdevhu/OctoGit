import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { NetImage } from './ui/NetImage';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';

export function TileImage({ uri, icon, size, contain }) {
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setBad(false);
  }, [uri]);
  const box = { width: size, height: size, borderRadius: Math.round(size * 0.22) };
  if (!uri || bad) {
    return (
      <View style={[styles.tileImgWrap, box]}>
        <Ionicons name={icon} size={Math.round(size * 0.45)} color={ic(icon)} />
      </View>
    );
  }
  return (
    <View style={[styles.tileImgWrap, box, contain && styles.tileImgWrapLight]}>
      <NetImage
        uri={uri}
        size={size}
        style={{ width: '100%', height: '100%' }}
        resizeMode={contain ? 'contain' : 'cover'}
        onError={() => setBad(true)}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  tileImgWrap: { overflow: 'hidden', backgroundColor: C.gray, alignItems: 'center', justifyContent: 'center' },
  tileImgWrapLight: { backgroundColor: '#eef1f4', padding: 6 },
}));
