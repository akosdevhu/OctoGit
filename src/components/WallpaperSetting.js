import React, { useState } from 'react';
import { Text, Image, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetGroup } from './SettingsParts';
import { Btn } from './ui/Btn';
import { WallpaperSheet } from './WallpaperSheet';
import { useWallpaper } from '../storage/wallpaper';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';

// A Beállítások sora: az aktuális hátteret mutatja, koppintásra a választó lap nyílik meg.
export function WallpaperSetting() {
  const { uri } = useWallpaper();
  const [open, setOpen] = useState(false);
  return (
    <SetGroup title={T2('Háttérkép', 'Wallpaper')}>
      <Btn style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => setOpen(true)}>
        <View style={[styles.thumb, { backgroundColor: C.bg, borderColor: C.grayHi }]}>
          {!!uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} />}
        </View>
        <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>
          {uri ? T2('Saját kép', 'My picture') : T2('Sima fekete', 'Plain black')}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </Btn>
      <WallpaperSheet visible={open} onClose={() => setOpen(false)} />
    </SetGroup>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, overflow: 'hidden', marginRight: 12 },
});
