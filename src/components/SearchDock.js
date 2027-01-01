import React, { useState, useRef, useEffect } from 'react';
import { View, TextInput, Animated, Pressable, Keyboard, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Btn } from './ui/Btn';
import { LiquidFill, useLiveGlass } from './glass/LiquidFill';
import { LiquidShine } from './glass/LiquidShine';
import { GlassPill } from './glass/GlassPill';
import { solidFilter, SOLID_OFF } from './ui/Chips';
import { useGlassOff, AMOLED_FILL, AMOLED } from '../storage/glassOff';
import { T2, tr, useLang } from '../i18n/index';
import { exploreDock, reposDock } from '../navigation/searchDock';
import { C, GLASS, SQ, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { isM3, partKit, themedStyles } from '../theme/theme';

// A kereső lefelé görgetve kicsúszik a fejléc mögé, visszafelé görgetve bárhol visszajön (nem kicsinyül).
// backdrop: a lista háttérforrásának neve, hogy az üveg a mögötte görgő tartalmat mossa el.
const DOCKS = {
  repos: { dock: reposDock, hint: 'Keresés a repóid között' },
  explore: { dock: exploreDock, hint: 'Keresés az összes repó között' },
};
const PAD = 14;

// A mező magassága.
export const dockFieldHeight = () => (isM3('search') ? 50 : 44);
export const dockRowHeight = () => dockFieldHeight() + 2;

// compact: a fejlécben, a kapszula mellett (margók nélkül, rövid súgószöveggel, a megadott magassággal).
// onFocusChange: a fejléc ebből tudja, mikor nyissa teljes szélességre.
export function SearchDock({ kind, backdrop, compact, height, onFocusChange }) {
  useLang();
  const { dock, hint } = DOCKS[kind];
  const { query, filterVisible, filtersActive, onFilter } = dock.use();
  const input = useRef(null);
  const [focused, setFocused] = useState(false);
  const focus = (on) => {
    setFocused(on);
    if (onFocusChange) onFocusChange(on);
  };
  // 0: a szűrő gomb a keresőben van, 1: különvált tőle. A mező margója is ezt követi, ezért JS-meghajtású.
  const filterAnim = useRef(new Animated.Value(0)).current;
  const firstSplit = useRef(true);

  useEffect(() => {
    // Az első alkalommal megvárjuk, amíg maga a kereső beúszik.
    const delay = firstSplit.current && filterVisible ? 250 : 0;
    firstSplit.current = false;
    const anim = Animated.timing(filterAnim, { toValue: filterVisible ? 1 : 0, duration: 280, delay, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [filterVisible, filterAnim]);
  // A billentyűzet eltűnésekor (pl. vissza gomb) a mező elveszti a fókuszt, és a kereső azonnal összecsukódik:
  // nem várunk az onBlur-re. iOS-en már az eltűnés kezdetén szól az esemény, Androidon csak a végén van ilyen.
  useEffect(() => {
    const sub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      focus(false);
      if (input.current) input.current.blur();
    });
    return () => sub.remove();
  }, []);

  const M3 = isM3('search');
  const off = useGlassOff();
  const liquid = partKit('search') === 'liquidglass';
  const live = useLiveGlass(liquid, !!backdrop);
  const h = height || dockFieldHeight();
  const placeholder = compact && !focused ? T2('Keresés', 'Search') : tr(hint);
  const r = M3 || compact ? h / 2 : SH.field;
  const skin = [styles.skin, { borderRadius: r }, liquid && styles.skinGlass, liquid && backdrop && styles.skinOver, live && styles.skinLive];

  const step = (inputRange, outputRange) => filterAnim.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  // A nyak színe a gomb felületéhez igazodik.
  const neckColor = off ? AMOLED : solidFilter() ? SOLID_OFF.backgroundColor : compact ? 'rgba(255,255,255,0.14)' : C.btn;

  return (
    <View style={[styles.row, { height: h }, compact && styles.compact]}>
      <Animated.View style={[styles.field, { marginRight: step([0, 0.55, 0.8, 1], [0, h + 2, h + 14, h + 8]) }]}>
        {compact ? (
          // A fejlécben ugyanaz az üveg, mint a mellette lévő kapszulán.
          <GlassPill r={r} />
        ) : (
          <>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, skin]} />
            {liquid && <LiquidFill r={r} live={live} backdrop={backdrop} />}
          </>
        )}
        <Pressable style={[styles.content, compact && styles.above]} accessible={false} onPress={() => input.current && input.current.focus()}>
          <Ionicons name="search-outline" size={18} color={ic('search-outline')} />
          <TextInput
            ref={input}
            onFocus={() => focus(true)}
            onBlur={() => focus(false)}
            style={styles.input}
            value={query}
            onChangeText={(q) => dock.set({ query: q })}
            placeholder={placeholder}
            placeholderTextColor={C.dim}
            returnKeyType="search"
            accessibilityLabel={tr(hint)}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!query && (
            <Btn onPress={() => dock.set({ query: '' })} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={ic('close-circle')} />
            </Btn>
          )}
        </Pressable>
      </Animated.View>
      {/* "Csepp-nyak" a mező és a gomb között: fix méretű, csak összenyomódik és elhalványul. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.neck,
          {
            right: h - 6,
            opacity: step([0.3, 0.5, 0.75, 0.85], [0, 1, 1, 0]),
            transform: [{ scaleY: step([0.4, 0.85], [1, 0.1]) }],
          },
        ]}
      >
        <Svg width={20} height={h * 0.65} viewBox="0 0 10 10" preserveAspectRatio="none">
          <Path d="M0 0 Q5 6 10 0 L10 10 Q5 4 0 10 Z" fill={neckColor} />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents={filterVisible ? 'auto' : 'none'}
        style={[
          styles.filterSlot,
          {
            width: h,
            height: h,
            opacity: step([0.1, 0.35], [0, 1]),
            transform: [{ scale: step([0, 0.55, 0.8, 0.9, 1], [0.6, 1, 0.92, 1.05, 1]) }],
          },
        ]}
      >
        <Btn
          noGlass={compact || solidFilter()}
          style={[styles.filterBtn, { width: h, height: h, borderRadius: M3 || compact ? h / 2 : SQ }, solidFilter() && SOLID_OFF, solidFilter() && off && AMOLED_FILL, compact && styles.filterGlass]} onPress={() => onFilter && onFilter()} activeOpacity={0.8}>
          {compact && <GlassPill r={h / 2} />}
          <View style={compact ? styles.above : null}>
            <Ionicons name="options-outline" size={M3 ? 22 : 20} color={ic('options-outline')} />
          </View>
          {filtersActive && <View style={styles.filterDot} />}
          {!compact && solidFilter() && <LiquidShine r={M3 ? h / 2 : SQ} />}
        </Btn>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => {
  const M3 = isM3('search');
  return {
    row: { marginTop: 2, marginHorizontal: PAD, flexDirection: 'row' },
    field: { flex: 1 },
    filterSlot: { position: 'absolute', top: 0, right: 0 },
    neck: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
    above: { zIndex: 1 },
    filterGlass: { backgroundColor: 'transparent', borderWidth: 0, elevation: 0, shadowOpacity: 0 },
    compact: { marginTop: 0, marginHorizontal: 0 },
    skin: { backgroundColor: M3 ? C.gray : C.card, borderWidth: M3 ? 0 : 1, borderColor: C.gray },
    skinGlass: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'transparent' },
    // Tartalom fölött, élő üveg nélkül: sötét, de áttetsző, hogy a szöveg olvasható maradjon.
    skinOver: { backgroundColor: 'rgba(30,30,32,0.85)' },
    skinLive: { backgroundColor: 'transparent' },
    content: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: M3 ? 16 : 12, paddingRight: 12, gap: M3 ? 12 : 8 },
    input: { flex: 1, color: C.text, fontSize: M3 ? 16 : 14, padding: 0 },
    filterBtn: { backgroundColor: C.btn, ...(M3 ? null : GLASS), alignItems: 'center', justifyContent: 'center' },
    filterDot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
  };
});
