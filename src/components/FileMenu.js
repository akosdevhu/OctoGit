import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { LiquidPanel, PANEL_GLASS } from './glass/LiquidShine';
import { GlassPortal, useGlassStage } from './glass/GlassLayer';
import { T2 } from '../i18n/index';
import { C, SH } from '../theme/colors';
import { isM3, themedStyles, partKit, W } from '../theme/theme';
import { useGlassOff, AMOLED } from '../storage/glassOff';

const MENU_W = 220;

// Egy fájl hárompontos menüje: a ⋯ gomb alatt (ha ott nem fér el, fölötte) nyílik.
export function FileMenu({ anchor, onClose, onPick, items: custom }) {
  const { height: H } = useWindowDimensions();
  const stage = useGlassStage();
  const liquid = partKit('dialog') === 'liquidglass';
  const off = useGlassOff();
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(p, { toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [p]);

  // Saját menüpontokkal (`items`) más helyen is használható, ugyanezzel a kinézettel.
  const items = custom || [
    { k: 'edit', icon: 'create-outline', label: T2('Szerkesztés', 'Edit') },
    { k: 'move', icon: 'arrow-redo-outline', label: T2('Áthelyezés', 'Move') },
    { k: 'delete', icon: 'trash-outline', label: T2('Törlés', 'Delete'), danger: true },
  ];
  const menuH = items.length * 48 + 18;
  const below = anchor.y + anchor.h + 4;
  const up = below + menuH > H - 24;
  const top = up ? Math.max(40, anchor.y - menuH - 4) : below;

  const menu = (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Pressable style={[StyleSheet.absoluteFill, styles.scrim, liquid && styles.scrimLiquid]} onPress={onClose} />
      <Animated.View
        style={[
          styles.menu,
          liquid && styles.menuLiquid,
          liquid && PANEL_GLASS && styles.menuGlass,
          liquid && off && !PANEL_GLASS && { backgroundColor: AMOLED },
          { top, opacity: p, transform: [{ translateY: p.interpolate({ inputRange: [0, 1], outputRange: [up ? 8 : -8, 0] }) }] },
        ]}
      >
        {liquid && PANEL_GLASS && <LiquidPanel r={SH.menu + 4} />}
        {items.map((it) => (
          <Btn key={it.k} style={styles.row} onPress={() => onPick(it.k)}>
            <Ionicons name={it.icon} size={19} color={it.danger ? C.red : C.soft} />
            <Text style={[styles.text, it.danger && { color: C.red }]} numberOfLines={1}>{it.label}</Text>
          </Btn>
        ))}
      </Animated.View>
    </View>
  );
  return liquid && stage ? <GlassPortal onBack={onClose}>{menu}</GlassPortal> : menu;
}

const styles = themedStyles(() => {
  const M3 = isM3('dialog');
  return {
    layer: { zIndex: 50, elevation: 50 },
    scrim: { backgroundColor: 'rgba(0,0,0,0.25)' },
    // Üvegnél csak enyhe sötétítés, hogy a nyitó gomb X-e világos maradjon.
    scrimLiquid: { backgroundColor: 'rgba(0,0,0,0.1)' },
    menu: {
      position: 'absolute',
      right: 24,
      width: MENU_W,
      padding: 6,
      borderRadius: SH.menu + 4,
      backgroundColor: M3 ? C.gray : '#161616',
      borderWidth: M3 ? 0 : 1,
      borderColor: C.grayHi,
      elevation: 12,
    },
    menuLiquid: { backgroundColor: 'rgba(34,34,34,0.96)', borderWidth: 0 },
    menuGlass: { backgroundColor: 'transparent', elevation: 0 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      height: 48,
      paddingHorizontal: 12,
      borderRadius: Math.max(SH.menu - 4, 8) + 1,
    },
    text: { flex: 1, color: C.text, fontSize: M3 ? 16 : 15, fontWeight: W('600') },
  };
});
