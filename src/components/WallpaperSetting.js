import React, { useState } from 'react';
import { Image, View, StyleSheet } from 'react-native';
import { SetButton, SetControlRow } from './SettingsParts';
import { WallpaperSheet } from './WallpaperSheet';
import { useWallpaper } from '../storage/wallpaper';
import { T2 } from '../i18n/index';
import { C } from '../theme/colors';

// A Beállítások sora: az aktuális hátteret mutatja, a gombbal a választó lap nyílik meg.
export function WallpaperSetting() {
  const { uri } = useWallpaper();
  const [open, setOpen] = useState(false);
  return (
    <>
      <SetControlRow
        label={T2('Háttérkép', 'Wallpaper')}
        extra={
          <View style={[styles.thumb, { backgroundColor: C.bg, borderColor: C.grayHi }]}>
            {!!uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} />}
          </View>
        }
      >
        <SetButton title={T2('Módosítás', 'Change')} onPress={() => setOpen(true)} />
      </SetControlRow>
      <WallpaperSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 24, height: 24, borderRadius: 6, borderWidth: 1, overflow: 'hidden' },
});
