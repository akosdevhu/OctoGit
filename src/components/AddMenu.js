import { LiquidPanel, PANEL_GLASS } from './glass/LiquidShine';
import { GlassPortal, useGlassStage } from './glass/GlassLayer';
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, BackHandler } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { tr } from '../i18n/index';
import { C, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { isM3, themedStyles, W, partKit } from '../theme/theme';

const MENU_W = 264;
const ICON_BOX = 26;

// Fent jobbra nyílik (a "+" gomb alól): a menü a gomb sarkából "nő ki".
// Csak natív meghajtású (transform + opacity) animáció fut, így nem terheli a JS szálat.
function useMenuIn() {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, {
      toValue: 1,
      duration: isM3('dialog') ? 220 : 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [p]);
  return p;
}

export function AddMenu({ anchor, onClose, onPick, canPush }) {
  const p = useMenuIn();
  const stage = useGlassStage();
  const liquid = partKit('dialog') === 'liquidglass';
  // Nem Modal, hanem az ablak saját rétege, így az üveg látja és elmossa a mögötte lévő tartalmat.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);
  const caps = [];
  if (canPush) {
    caps.push([
      { k: 'file', icon: 'document-text-outline', label: 'Új fájl létrehozása' },
      { k: 'upload', icon: 'cloud-upload-outline', label: 'Fájlok feltöltése' },
      { k: 'folder', icon: 'folder-outline', label: 'Új mappa létrehozása' },
    ]);
  }
  caps.push([
    { k: 'issue', icon: 'alert-circle-outline', label: 'Új issue' },
    { k: 'pr', icon: 'git-pull-request-outline', label: 'Új pull request' },
  ]);

  const top = anchor ? anchor.y + anchor.h + 8 : 100;
  const enter = {
    opacity: p,
    transform: [
      // a skálázás középpont körül történik; az eltolás a jobb felső sarokhoz "rögzíti" a menüt
      { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [MENU_W * 0.09, 0] }) },
      { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
      { scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) },
    ],
  };

  const menu = (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, liquid && styles.scrimLiquid, { opacity: p }]} pointerEvents="none" />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View style={[styles.addMenuWrap, { top, right: 14 }, enter]}>
        {caps.map((items, ci) => (
          <View key={ci} style={[styles.addMenu, liquid && GLASS_PANEL]}>
            {liquid && <LiquidPanel r={SH.menu + 4} />}
            {items.map((it, i) => {
              const tint = ic(it.icon);
              return (
                <View key={it.k}>
                  {i > 0 && <View style={styles.addMenuSep} />}
                  <Btn style={styles.addMenuRow} onPress={() => onPick(it.k)}>
                    <View style={styles.addMenuIcon}>
                      <Ionicons name={it.icon} size={19} color={tint} />
                    </View>
                    <Text style={styles.addMenuText} numberOfLines={1}>
                      {tr(it.label)}
                    </Text>
                  </Btn>
                </View>
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
  return liquid && stage ? <GlassPortal onBack={onClose}>{menu}</GlassPortal> : menu;
}

// Üveges panel: Android 13+ alatt maga az üveg a háttér, régebbin áttetsző sötét felület.
const GLASS_PANEL = {
  backgroundColor: PANEL_GLASS ? 'transparent' : 'rgba(34,34,34,0.86)',
  borderWidth: 0,
  elevation: 0,
  shadowOpacity: 0,
  ...(PANEL_GLASS ? { overflow: 'visible' } : null),
};

const styles = themedStyles(() => {
  const M3 = isM3('dialog');
  return {
    layer: { zIndex: 50, elevation: 50 },
    scrim: { backgroundColor: 'rgba(0,0,0,0.38)' },
    // Üvegnél csak enyhe sötétítés, hogy a nyitó gomb X-e világos maradjon.
    scrimLiquid: { backgroundColor: 'rgba(0,0,0,0.1)' },
    addMenuWrap: { position: 'absolute', width: MENU_W, gap: 10 },
    addMenu: {
      // M3 menü: tonális felület, keret nélkül; klasszikus: finom keret és árnyék
      backgroundColor: M3 ? C.gray : '#161616',
      borderWidth: M3 ? 0 : 1,
      borderColor: C.grayHi,
      borderRadius: SH.menu + 4,
      overflow: 'hidden',
      padding: 6,
      elevation: 12,
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
    },
    // Az elválasztó a szöveg előtt indul (az ikon alatt nincs vonal), ezért nem fut végig a teljes szélességen.
    addMenuSep: {
      height: StyleSheet.hairlineWidth,
      marginLeft: 12 + ICON_BOX + 12,
      marginRight: 10,
      backgroundColor: C.grayHi,
      opacity: 0.7,
    },
    // A sor kerekítése szándékosan nem egyezik a gomb-kerekítéssel (SH.btn), így nem lesz belőle teljesen kerek pirula.
    addMenuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 48,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: Math.max(SH.menu - 4, 8) + 1,
    },
    addMenuIcon: { width: ICON_BOX, alignItems: 'center', justifyContent: 'center' },
    addMenuText: { flex: 1, color: C.text, fontSize: M3 ? 16 : 15, fontWeight: W('600') },
  };
});