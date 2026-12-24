import React, { useRef, useEffect } from 'react';
import { View, TextInput, Animated, Pressable, Keyboard, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { LiquidFill, useLiveGlass } from './glass/LiquidFill';
import { LiquidShine } from './glass/LiquidShine';
import { solidFilter, SOLID_OFF } from './ui/Chips';
import { tr, useLang } from '../i18n/index';
import { exploreDock, reposDock } from '../navigation/searchDock';
import { C, GLASS, SQ, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { moveTo } from '../theme/motion';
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

export function SearchDock({ kind, backdrop }) {
  useLang();
  const { dock, hint } = DOCKS[kind];
  const { query, filterVisible, filtersActive, onFilter } = dock.use();
  const input = useRef(null);
  const filterAnim = useRef(new Animated.Value(filterVisible ? 1 : 0)).current;

  useEffect(() => {
    moveTo(filterAnim, { toValue: filterVisible ? 1 : 0, stiffness: 210, damping: 22, mass: 0.9, useNativeDriver: false }).start();
  }, [filterVisible, filterAnim]);
  // A billentyűzet eltűnésekor (pl. vissza gomb) a mező elveszti a fókuszt.
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => input.current && input.current.blur());
    return () => sub.remove();
  }, []);

  const M3 = isM3('search');
  const liquid = partKit('search') === 'liquidglass';
  const live = useLiveGlass(liquid, !!backdrop);
  const h = dockFieldHeight();
  const r = M3 ? h / 2 : SH.field;
  const skin = [styles.skin, { borderRadius: r }, liquid && styles.skinGlass, liquid && backdrop && styles.skinOver, live && styles.skinLive];

  return (
    <View style={[styles.row, { height: h }]}>
      <View style={styles.field}>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, skin]} />
        {liquid && <LiquidFill r={r} live={live} backdrop={backdrop} />}
        <Pressable style={styles.content} accessible={false} onPress={() => input.current && input.current.focus()}>
          <Ionicons name="search-outline" size={18} color={ic('search-outline')} />
          <TextInput
            ref={input}
            style={styles.input}
            value={query}
            onChangeText={(q) => dock.set({ query: q })}
            placeholder={tr(hint)}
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
      </View>
      <Animated.View
        pointerEvents={filterVisible ? 'auto' : 'none'}
        style={{
          width: Animated.multiply(filterAnim, h),
          marginLeft: Animated.multiply(filterAnim, 8),
          height: h,
          opacity: filterAnim.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.5, 1], extrapolate: 'clamp' }),
        }}
      >
        <Btn
          noGlass={solidFilter()}
          style={[styles.filterBtn, { width: h, height: h, borderRadius: M3 ? h / 2 : SQ }, solidFilter() && SOLID_OFF]} onPress={() => onFilter && onFilter()} activeOpacity={0.8}>
          <Ionicons name="options-outline" size={M3 ? 22 : 20} color={ic('options-outline')} />
          {filtersActive && <View style={styles.filterDot} />}
          {solidFilter() && <LiquidShine r={M3 ? h / 2 : SQ} />}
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
