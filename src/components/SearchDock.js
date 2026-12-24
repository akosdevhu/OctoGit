import React, { useState, useRef, useEffect, useMemo } from 'react';
import { View, Text, TextInput, Animated, Pressable, Keyboard, Easing, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { LiquidShine } from './glass/LiquidShine';
import { LiquidFill, useLiveGlass } from './glass/LiquidFill';
import { T2, tr, useLang } from '../i18n/index';
import { TABS } from '../navigation/CapsuleNav';
import { exploreDock, reposDock, headerHide } from '../navigation/searchDock';
import { C, GLASS, SQ, SH } from '../theme/colors';
import { ic } from '../theme/icons';
import { TOP_INSET } from '../theme/insets';
import { moveTo } from '../theme/motion';
import { isM3, partKit, themedStyles } from '../theme/theme';

// Az animáció csak eltolást és átlátszóságot használ, ezért natívan fut és képkockára követi a görgetést.
// Magasságban arányos kicsinyítéssel (scale) megy össze, így a sarkok és a szöveg nem torzulnak.
// A szélességet egy lekerekített "ablak" vágja le. A benne jobbra csúszó mező adja a bal
// szélét, a balra csúszó ablak pedig a jobb szélét (ha ott is helyet kell hagyni, pl. a plusz gombnak).

// Oldalanként: melyik fül, hol legyen a mező jobb széle felérve (a képernyő szélétől), a hosszú helyőrző, és
// small: a felért mező magassága, a mellette lévő fejléc-elemhez igazítva (plusz gomb: 40, profilkép: 42).
const DOCKS = {
  repos: { dock: reposDock, page: 1, right: 16 + 40 + 12, small: 40, hint: 'Keresés a repóid között' }, // margó + plusz gomb + köz
  explore: { dock: exploreDock, page: 3, right: 16, small: 42, hint: 'Keresés az összes repó között' },
};
const PAD = 14;
const TITLE_LEFT = 70; // fejléc: 16 margó + 42 profilkép + 12 köz
const HEADER_ROW = 66;

// A nyitott mező magassága.
export const dockFieldHeight = () => (isM3('search') ? 50 : 44);
export const dockRowHeight = () => dockFieldHeight() + 2;
// Ennyi görgetés alatt ér fel a mező a fejléc sorába (pont ennyit tesz meg függőlegesen is).
export const dockTravel = (headerH) => headerH + 2 - (TOP_INSET + (HEADER_ROW - dockFieldHeight()) / 2);

export function SearchDock({ kind, position, pager, width, headerH }) {
  useLang();
  const { dock, page, right, small, hint } = DOCKS[kind];
  const { query, filterVisible, filtersActive, onFilter, collapsed } = dock.use();
  const [titleW, setTitleW] = useState(100);
  const [focused, setFocused] = useState(false);
  const input = useRef(null);
  // Összehúzott állapotban fókuszálva a mező a teljes fejlécsorra kinyílik.
  const open = focused && collapsed;
  const focus = useRef(new Animated.Value(0)).current;
  const filterAnim = useRef(new Animated.Value(filterVisible ? 1 : 0)).current;

  useEffect(() => {
    moveTo(filterAnim, { toValue: filterVisible ? 1 : 0, stiffness: 210, damping: 22, mass: 0.9, useNativeDriver: true }).start();
  }, [filterVisible, filterAnim]);
  useEffect(() => {
    const cfg = { toValue: open ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true };
    Animated.timing(focus, cfg).start();
    if (!open) return undefined;
    Animated.timing(headerHide, cfg).start();
    return () => Animated.timing(headerHide, { ...cfg, toValue: 0 }).start();
  }, [open, focus]);
  // A billentyűzet eltűnésekor (pl. vissza gomb) vagy fülváltáskor a mező összecsukódik.
  useEffect(() => {
    const blur = () => input.current && input.current.blur();
    const sub = Keyboard.addListener('keyboardDidHide', blur);
    const off = pager && pager.subscribe((i) => i !== page && blur());
    return () => {
      sub.remove();
      if (off) off();
    };
  }, [pager, page]);

  const M3 = isM3('search');
  const liquid = partKit('search') === 'liquidglass';
  const live = useLiveGlass(liquid);
  const h = dockFieldHeight();
  const r = M3 ? h / 2 : SH.field;
  const travel = dockTravel(headerH);
  const fieldW = width - 2 * PAD; // állandó: a szűrő gomb helyét is a levágás adja, nem átméretezés
  const inset = Math.max(0, TITLE_LEFT + titleW + 12 - PAD); // ennyivel húzódik be balról
  const outset = right - PAD; // ennyivel húzódik be jobbról
  const endScale = small / h;

  // Minden eltolás és méretarány egyszer épül fel; natív animációnál a képkockánkénti újraépítés elrontaná.
  const a = useMemo(() => {
    const steps = [0, 0.25, 0.5, 0.75, 1];
    const front = [0, 0.43, 0.85, 0.93, 1]; // a behúzás az elején gyorsabb, hogy ne takarja el a címet
    const along = steps.map((p) => p * travel);
    const at = (input_, output) => dock.scroll.interpolate({ inputRange: input_, outputRange: output, extrapolate: 'clamp' });
    const half = fieldW / 2;
    const scales = steps.map((p) => 1 + (endScale - 1) * p);
    // A kicsinyítés a mező közepe körül történik, ezért a két szél eltolását ezzel korrigáljuk.
    const leftAt = (d, k) => d / k + half * (1 - 1 / k);
    const rightAt = (d, k) => d / k - half * (1 / k - 1);
    const lefts = scales.map((k, i) => leftAt(inset * front[i], k));
    const rights = scales.map((k, i) => rightAt(outset * front[i], k));
    // Szétnyitva a mező a fejléc 16-os margóiig ér, és visszaveszi a teljes (1-es) méretét: kicsinyítve a
    // mező keskenyebb lenne, mint a fejlécsor.
    const openLeft = 16 - PAD;
    const openRight = 16 - PAD;
    const mixOpen = (node, to) => Animated.add(node, Animated.multiply(focus, Animated.subtract(to, node)));
    const withFilter = Animated.add(at(along, rights), Animated.multiply(filterAnim, at(along, scales.map((k) => (h + 8) / k))));
    const rightShift = mixOpen(withFilter, openRight);
    return {
      up: at([0, travel], [0, -travel]),
      scale: mixOpen(at(along, scales), 1),
      inward: mixOpen(at(along, lefts), openLeft),
      back: rightShift,
      outward: Animated.multiply(rightShift, -1),
      longHint: at([0, travel * 0.4], [1, 0]),
      shortHint: at([travel * 0.4, travel], [0, 1]),
      filterOpacity: Animated.multiply(filterAnim, Animated.subtract(1, focus)),
      narrow: lefts[4] + rights[4],
      filterNarrow: (h + 8) / endScale,
    };
  }, [dock, travel, fieldW, inset, outset, endScale, h, focus, filterAnim]);

  const skin = [styles.skin, { borderRadius: r }, liquid && styles.skinGlass, live && styles.skinLive];
  const longText = tr(hint);
  const inputRight = (open || !collapsed ? 0 : Math.max(0, a.narrow + (filterVisible ? a.filterNarrow : 0))) + (query ? 30 : 0);

  return (
    // Kívül a lapozás, beljebb a görgetés mozgatja.
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.layer,
        { transform: [{ translateX: position.interpolate({ inputRange: [page - 1, page, page + 1], outputRange: [width, 0, -width], extrapolate: 'clamp' }) }] },
      ]}
    >
      {/* Láthatatlan felirat: ebből tudjuk, hol ér véget a fejléc címe. */}
      <View pointerEvents="none" style={styles.measure}>
        <Text style={styles.title} numberOfLines={1} onLayout={(e) => setTitleW(Math.ceil(e.nativeEvent.layout.width))}>
          {tr(TABS[page].label)}
        </Text>
      </View>
      <Animated.View pointerEvents="box-none" style={[styles.row, { top: headerH + 2, height: h, transform: [{ translateY: a.up }] }]}>
        <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: [{ scale: a.scale }] }]}>
          <Animated.View pointerEvents="box-none" style={[styles.window, { borderRadius: r, transform: [{ translateX: a.outward }] }]}>
            {/* Az ablak elmozdulását itt visszavesszük, így a mező bal szélét csak az inward határozza meg. */}
            <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: [{ translateX: a.back }] }]}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: a.inward }] }]}>
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, skin]} />
                {liquid && <LiquidFill r={r} live={live} />}
                <Pressable style={styles.content} accessible={false} onPress={() => input.current && input.current.focus()}>
                  <Pressable disabled={!open} hitSlop={12} onPress={() => input.current && input.current.blur()} accessibilityLabel={open ? T2('Vissza', 'Back') : undefined}>
                    <Ionicons name={open ? 'arrow-back' : 'search-outline'} size={18} color={ic(open ? 'arrow-back' : 'search-outline')} />
                  </Pressable>
                  {/* A beírt szöveg ne fusson a levágott részbe: a mező szélessége a látható részhez igazodik. */}
                  <View style={[styles.inputBox, { marginRight: inputRight }]}>
                    <TextInput
                      ref={input}
                      style={styles.input}
                      value={query}
                      onChangeText={(q) => dock.set({ query: q })}
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                      returnKeyType="search"
                      accessibilityLabel={longText}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    {!query && (
                      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                        <Animated.Text numberOfLines={1} style={[styles.hint, { lineHeight: h - 2, opacity: a.longHint }]}>
                          {longText}
                        </Animated.Text>
                        <Animated.Text numberOfLines={1} style={[styles.hint, { lineHeight: h - 2, opacity: a.shortHint }]}>
                          {T2('Keresés', 'Search')}
                        </Animated.Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              </Animated.View>
            </Animated.View>
            {/* A mező jobb oldali íve kicsúszik az ablakból, ezért a keretét itt, az ablakkal együtt rajzoljuk meg. */}
            <View pointerEvents="none" style={[styles.cap, { width: r + 1 }]}>
              <View style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: fieldW }}>
                {liquid ? <LiquidShine r={r} /> : <View style={[StyleSheet.absoluteFill, skin, styles.capSkin]} />}
              </View>
            </View>
            {!!query && (
              <Btn style={styles.clear} onPress={() => dock.set({ query: '' })} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={ic('close-circle')} />
              </Btn>
            )}
          </Animated.View>
        </Animated.View>
        <Animated.View
          pointerEvents={filterVisible && !open ? 'auto' : 'none'}
          style={{ position: 'absolute', right: 0, top: 0, width: h, height: h, opacity: a.filterOpacity, transform: [{ scale: a.scale }] }}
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
    row: { position: 'absolute', left: PAD, right: PAD },
    window: { flex: 1, overflow: 'hidden' },
    skin: { backgroundColor: M3 ? C.gray : C.card, borderWidth: M3 ? 0 : 1, borderColor: C.gray },
    skinGlass: { backgroundColor: 'rgba(255,255,255,0.07)', borderColor: 'transparent' },
    skinLive: { backgroundColor: 'transparent' },
    capSkin: { backgroundColor: 'transparent' },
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
