import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BlurView } from '../../lib/optional';

export function GlassBlur({ r, target, intensity = 100 }) {
  if (!BlurView) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: r, overflow: 'hidden' }]}>
      <BlurView
        intensity={intensity}
        tint="dark"
        blurTarget={target}
        blurMethod="dimezisBlurView"
        experimentalBlurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
