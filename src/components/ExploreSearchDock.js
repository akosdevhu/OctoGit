import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { LiquidShine } from './glass/LiquidShine';
import { LiquidFill, useLiveGlass } from './glass/LiquidFill';
import { T2, tr, useLang } from '../i18n/index';
import { TABS } from '../navigation/CapsuleNav';
import { useDock, setDock, dockScroll } from '../navigation/exploreDock';
import { C, GLASS, SQ, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { TOP_INSET } from '../theme/insets';
import { moveTo } from '../theme/motion';
import { isM3, partKit, themedStyles } from '../theme/theme';

// Az animáció csak eltolást és átlátszóságot használ, ezért natívan fut és képkockára követi a görgetést.
// A mező ettől nem méreteződik át: egy álló, lekerekített "ablak" vágja le, amiben a mező jobbra csúszik.
// Így a bal széle halad befelé, a jobb széle helyben marad.

const EXPLORE_PAGE = 3;
const PAD = 14;
const TITLE_LEFT = 70; // fejléc: 16 margó + 42 profilkép + 12 köz
const HEADER_ROW = 66;

// A magasság mindkét helyzetben ugyanaz (az átméretezés torzítana).
export const dockFieldHeight = () => (isM3('search') ? 50 : 44);
export const dockRowHeight = () => dockFieldHeight() + 2;
// Ennyi görgetés alatt ér fel a mező a fejléc sorába (pont ennyit tesz meg függőlegesen is).
export const dockTravel = (headerH) => headerH + 2 - (TOP_INSET + (HEADER_ROW - dockFieldHeight()) / 2);

export function ExploreSearchDock({ position, width, headerH }) {
  useLang();
  const { query, filterVisible, filtersActive, onFilter, collapsed } = useDock();
  const [titleW, setTitleW] = useState(100);
  const [fieldW, setFieldW] = useState(width - 2 * PAD);
  const filterAnim = useRef(new Animated.Value(filterVisible ? 1 : 0)).current;
  useEffect(() => {
    moveTo(filterAnim, { toValue: filterVisible ? 1 : 0, stiffness: 210, damping: 22, mass: 0.9, useNativeDriver: false }).start();
  }, [filterVisible, filterAnim]);

  const M3 = isM3('search');
  const liquid = partKit('search') === 'liquidglass';
  const live = useLiveGlass(liquid);
  const h = dockFieldHeight();
  const r = M3 ? h / 2 : SH.field;
  const travel = dockTravel(headerH);
  const inset = Math.max(0, TITLE_LEFT + titleW + 12 - PAD); // ennyivel húzódik be balról
  const at = (input, output) => dockScroll.interpolate({ inputRange: input, outputRange: output, extrapolate: 'clamp' });
  const up = at([0, travel], [0, -travel]);
  // A behúzás a mozgás elején gyorsabb, hogy a mező ne takarja el a címet felfelé menet.
  const inward = at([0, travel * 0.5, travel], [0, inset * 0.85, inset]);
  const skin = [styles.skin, { borderRadius: r }, liquid && styles.skinGlass, live && styles.skinLive];
  const longText = tr('Keresés az összes repó között');

  return (
    // Kívül a lapozás, beljebb a görgetés mozgatja.
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.layer,
        { transform: [{ translateX: position.interpolate({ inputRange: [EXPLORE_PAGE - 1, EXPLORE_PAGE], outputRange: [width, 0], extrapolate: 'clamp' }) }] },
      ]}
    >
      {/* Láthatatlan felirat: ebből tudjuk, hol ér véget a fejléc címe. */}
      <View pointerEvents="none" style={styles.measure}>
        <Text style={styles.title} numberOfLines={1} onLayout={(e) => setTitleW(Math.ceil(e.nativeEvent.layout.width))}>
          {tr(TABS[EXPLORE_PAGE].label)}
        </Text>
      </View>
      <Animated.View pointerEvents="box-none" style={[styles.row, { top: headerH + 2, height: h, transform: [{ translateY: up }] }]}>
        <View pointerEvents="box-none" style={[styles.window, { borderRadius: r }]} onLayout={(e) => setFieldW(e.nativeEvent.layout.width)}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: inward }] }]}>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, skin]} />
            {liquid && <LiquidFill r={r} live={live} shine={false} />}
            <View style={styles.content}>
              <Ionicons name="search-outline" size={18} color={ic('search-outline')} />
              {/* A beírt szöveg ne fusson a levágott részbe: felérve a mező szélessége a látható részhez igazodik. */}
              <View style={[styles.inputBox, { marginRight: (collapsed ? inset : 0) + (query ? 30 : 0) }]}>
                <TextInput
                  style={styles.input}
                  value={query}
                  onChangeText={(q) => setDock({ query: q })}
                  accessibilityLabel={longText}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                {!query && (
                  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    <Animated.Text numberOfLines={1} style={[styles.hint, { lineHeight: h - 2, opacity: at([0, travel * 0.4], [1, 0]) }]}>
                      {longText}
                    </Animated.Text>
                    <Animated.Text numberOfLines={1} style={[styles.hint, { lineHeight: h - 2, opacity: at([travel * 0.4, travel], [0, 1]) }]}>
                      {T2('Keresés', 'Search')}
                    </Animated.Text>
                  </View>
                )}
              </View>
            </View>
          </Animated.View>
          {/* A fényperem egyszer rajzolódik ki: itt a jobb oldali ívig, onnantól a lenti zárórész folytatja. */}
          {liquid && (
            <View pointerEvents="none" style={[styles.shineClip, { right: r }]}>
              <Animated.View style={[styles.shineField, { width: fieldW, transform: [{ translateX: inward }] }]}>
                <LiquidShine r={r} />
              </Animated.View>
            </View>
          )}
          {/* A mező jobb oldali íve kicsúszik az ablakból, ezért a keretét itt, állva rajzoljuk meg. */}
          <View pointerEvents="none" style={[styles.cap, { width: liquid ? r : r + 1 }]}>
            <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: fieldW }}>
              {liquid ? <LiquidShine r={r} /> : <View style={[StyleSheet.absoluteFill, skin, styles.capSkin]} />}
            </View>
          </View>
          {!!query && (
            <Btn style={styles.clear} onPress={() => setDock({ query: '' })} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={ic('close-circle')} />
            </Btn>
          )}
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
          <Btn style={[styles.filterBtn, { width: h, height: h, borderRadius: M3 ? h / 2 : SQ }]} onPress={() => onFilter && onFilter()} activeOpacity={0.8}>
            <Ionicons name="options-outline" size={M3 ? 22 : 20} color={ic('options-outline')} />
            {filtersActive && <View style={styles.filterDot} />}
          </Btn>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = themedStyles(() => {
  const M3 = isM3('search');
  return {
    layer: { ...StyleSheet.absoluteFillObject, zIndex: 21 },
    measure: { position: 'absolute', top: 0, left: 0, width: 400, alignItems: 'flex-start', opacity: 0 },
    title: { fontSize: 22, fontWeight: '800' },
    row: { position: 'absolute', left: PAD, right: PAD, flexDirection: 'row' },
    window: { flex: 1, overflow: 'hidden' },
    skin: { backgroundColor: M3 ? C.gray : C.card, borderWidth: M3 ? 0 : 1, borderColor: C.gray },
    skinGlass: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'transparent' },
    skinLive: { backgroundColor: 'transparent' },
    capSkin: { backgroundColor: 'transparent' },
    shineClip: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
    shineField: { position: 'absolute', top: 0, bottom: 0, left: 0 },
    cap: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden' },
    content: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: M3 ? 16 : 12, paddingRight: 12, gap: M3 ? 12 : 8 },
    inputBox: { flex: 1, alignSelf: 'stretch' },
    input: { flex: 1, color: C.text, fontSize: M3 ? 16 : 14, padding: 0 },
    hint: { position: 'absolute', left: 0, right: 0, color: C.dim, fontSize: M3 ? 16 : 14 },
    clear: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
    filterBtn: { backgroundColor: C.btn, ...(M3 ? null : GLASS), alignItems: 'center', justifyContent: 'center' },
    filterDot: { position: 'absolute', top: 9, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
  };
});
