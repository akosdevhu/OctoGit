import React, { useState } from 'react';
import { View, Text, Image, Pressable, ActivityIndicator, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appAlert } from './AppAlert';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { SheetModal, SheetScroll, SheetSurface } from './ui/SheetSurface';
import { useWallpaper, wallpaperUri, pickWallpaper, selectWallpaper, setWallpaperDim, deleteWallpaper } from '../storage/wallpaper';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

const GAP = 10;
const BORDER = 2;

const DIMS = [
  { v: 0.25, label: ['Enyhe', 'Light'] },
  { v: 0.45, label: ['Közepes', 'Medium'] },
  { v: 0.65, label: ['Erős', 'Strong'] },
];

export function WallpaperSheet({ visible, onClose }) {
  const { file, files, dim } = useWallpaper();
  const [busy, setBusy] = useState(false);
  const drag = useSheetDrag(onClose, visible);
  // A csempék mérete pontos szám: százalékos szélesség + aspectRatio mellett a sortörő rács magassága
  // rosszul mérődhet, és az alatta lévő elemek rácsúsznak.
  const { width: screenW } = useWindowDimensions();
  const [gridW, setGridW] = useState(0);
  const side = Math.floor(((gridW || screenW - 40) - GAP) / 2);
  const size = { width: side, height: side };

  const pick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await pickWallpaper();
    } catch (e) {
      appAlert(
        T2('Háttérkép', 'Wallpaper'),
        e && e.message === 'noperm'
          ? T2('Engedélyezd a képek elérését a rendszerbeállításokban.', 'Allow access to your photos in system settings.')
          : e && e.message === 'noimgpicker'
          ? 'npx expo install expo-image-picker'
          : T2('Nem sikerült beállítani a képet.', 'Could not set the picture.')
      );
    } finally {
      setBusy(false);
    }
  };

  const askDelete = (f) =>
    appAlert(T2('Kép törlése?', 'Delete picture?'), T2('A kép eltűnik a háttérképek közül.', 'The picture is removed from your wallpapers.'), [
      { text: T2('Mégse', 'Cancel'), style: 'cancel' },
      { text: T2('Törlés', 'Delete'), style: 'destructive', onPress: () => deleteWallpaper(f) },
    ]);

  const check = (
    <View style={styles.check}>
      <Ionicons name="checkmark-circle" size={22} color={C.accent} />
    </View>
  );

  return (
    <SheetModal visible={visible} onClose={onClose} drag={drag}>
      <View style={{ flex: 1 }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SheetSurface style={{ transform: [{ translateY: drag.y }] }}>
          <SheetGrab drag={drag} />
          <Text style={[sharedStyles.sheetTitle, { marginTop: 0, marginBottom: 18 }]}>{T2('Háttérkép', 'Wallpaper')}</Text>
          <SheetScroll chrome={318}>
            <View style={styles.grid} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
              <Btn noGlass style={[styles.tile, size, { backgroundColor: C.bg }, !file && styles.tileOn]} activeOpacity={0.7} onPress={() => selectWallpaper('')}>
                {!file && check}
                <Text style={styles.name}>{T2('Sima fekete', 'Plain black')}</Text>
              </Btn>
              {files.map((f) => (
                <Btn noGlass key={f} style={[styles.tile, size, styles.photo, file === f && styles.tileOn]} activeOpacity={0.8} onPress={() => selectWallpaper(f)}>
                  <Image source={{ uri: wallpaperUri(f) }} style={[styles.image, { width: side - 2 * BORDER, height: side - 2 * BORDER }]} resizeMode="cover" />
                  {file === f && check}
                  <Btn noGlass style={styles.trash} activeOpacity={0.7} onPress={() => askDelete(f)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={18} color="#fff" />
                  </Btn>
                </Btn>
              ))}
              <Btn noGlass style={[styles.tile, size, styles.add]} activeOpacity={0.7} onPress={pick}>
                {busy ? <ActivityIndicator color={C.muted} /> : <Ionicons name="add" size={30} color={C.soft} />}
                <Text style={styles.name}>{T2('Új kép', 'New picture')}</Text>
              </Btn>
            </View>
          </SheetScroll>
          {/* Sima háttérnél nincs mit sötétíteni: halványan látszik, de nem nyomható. */}
          <View pointerEvents={file ? 'auto' : 'none'} style={!file && { opacity: 0.4 }}>
            <Text style={sharedStyles.filterLabel}>{T2('Sötétítés', 'Dimming')}</Text>
            <View style={styles.dims}>
              {DIMS.map((d) => (
                <Btn key={d.v} style={[sharedStyles.seg, styles.dim, dim === d.v && sharedStyles.segOn]} onPress={() => setWallpaperDim(d.v)}>
                  <Text style={sharedStyles.segText}>{T2(d.label[0], d.label[1])}</Text>
                </Btn>
              ))}
            </View>
          </View>
          <Btn style={sharedStyles.primaryBtn} onPress={onClose}>
            <Text style={sharedStyles.primaryBtnText}>{T2('Kész', 'Done')}</Text>
          </Btn>
        </SheetSurface>
      </View>
    </SheetModal>
  );
}

// Kétoszlopos, négyzetes rács, mint a témaválasztónál (KitPicker).
const styles = themedStyles(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { justifyContent: 'flex-end', borderWidth: BORDER, borderColor: C.gray, borderRadius: 16, padding: 14, overflow: 'hidden' },
  tileOn: { borderColor: C.accent },
  // Képes csempénél nincs belső margó, különben a kép nem érne a keretig.
  photo: { padding: 0 },
  image: { position: 'absolute', top: 0, left: 0, borderRadius: 16 - BORDER },
  add: { alignItems: 'center', justifyContent: 'center', gap: 6, borderStyle: 'dashed', borderColor: C.muted },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  check: { position: 'absolute', top: 10, left: 10, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)' },
  trash: { position: 'absolute', top: 8, right: 8, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  dims: { flexDirection: 'row', gap: 8 },
  dim: { flex: 1, alignItems: 'center' },
}));
