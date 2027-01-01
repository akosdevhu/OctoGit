import React, { useState, useRef, useMemo, useEffect, useLayoutEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, PanResponder, Easing, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { RoundBtn } from './ui/RoundBtn';
import { T2, tr, useLang } from '../i18n/index';
import { TABS } from '../navigation/CapsuleNav';
import { NetImage } from './ui/NetImage';
import { updLabel } from '../services/updates';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { TOP_INSET } from '../theme/insets';
import { partKit, themedStyles } from '../theme/theme';
import { Wallpaper } from './Wallpaper';
import { useWallpaper } from '../storage/wallpaper';
import { GlassPill } from './glass/GlassPill';
import { SearchDock } from './SearchDock';
import { moveTo } from '../theme/motion';

const HEADER_SLIDE = 16;

const CAPSULE_H = 46;
// Belső margó (5) + profilkép (36) + köz (8) + a cím utáni hely (14).
const CAPSULE_EXTRA = 63;
// Melyik fülön melyik kereső kerül a kapszula mellé (a fül sorszáma szerint).
const HEADER_SEARCH = { 1: 'repos', 3: 'explore' };

const UPD_BIG_M = 12;

const UPD_BIG_TOP = 6;

const UPD_BIG_H = 78;

export const Header = React.memo(function Header({
  position,
  pager,
  width,
  onProfile,
  onMarkAll,
  onAdd,
  user,
  updateAvail,
  boardNew,
  updateBanner,
  updateExpanded,
  onUpdatePress,
  onUpdateDismiss,
  onUpdateCollapse,
  onMeasure,
  notice,
  onCapsuleTouch,
}) {
  useLang();
  const range = (i) => [i - 1, i, i + 1];
  // A kapszula az aktuális fül címéhez simul.
  const [titleWidths, setTitleWidths] = useState({});

  // A fül váltásáról esemény értesít (nem a görgetés minden képkockája), így a fejléc csak váltáskor rajzolódik újra.
  const [page, setPage] = useState(() => (pager ? pager.get() : 0));
  const titleW = Math.ceil((TABS[page] && titleWidths[tr(TABS[page].label)]) || 0);
  useEffect(() => {
    if (!pager) return undefined;
    setPage(pager.get());
    return pager.subscribe((i) => setPage(i));
  }, [pager]);

  // Liquid Glass módban nincs fejlécsáv, csak a profilkép és a cím mögött egy üvegkapszula.
  const liquid = partKit('head') === 'liquidglass';
  const rights = useMemo(
    () => [
      null,
      <RoundBtn icon="add" onPress={onAdd} style={liquid && styles.roundBig} glass={liquid} />,
      <RoundBtn icon="checkmark-done-outline" onPress={onMarkAll} style={liquid && styles.roundBig} glass={liquid} />,
      null,
    ],
    [onMarkAll, onAdd, liquid]
  );

  const wantPill = !!updateBanner && page === 0;
  const [mounted, setMounted] = useState(wantPill);
  const pillVis = useRef(new Animated.Value(wantPill ? 1 : 0)).current;
  useEffect(() => {
    if (!updateBanner) {
      setMounted(false);
      pillVis.setValue(0);
      return undefined;
    }
    if (wantPill) {
      setMounted(true);
      Animated.timing(pillVis, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    } else {
      Animated.timing(pillVis, { toValue: 0, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
    return undefined;
  }, [wantPill, updateBanner, pillVis]);
  const showPill = mounted && !!updateBanner;
  const rightVis = useRef(new Animated.Value(showPill ? 0 : 1)).current;
  useEffect(() => {
    if (showPill) {
      rightVis.stopAnimation();
      rightVis.setValue(0);
    } else {
      Animated.timing(rightVis, { toValue: 1, duration: 200, delay: 90, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  }, [showPill, rightVis]);

  const updP = useRef(new Animated.Value(updateExpanded ? 0 : 1)).current;
  const updIn = useRef(new Animated.Value(updateExpanded ? 0 : 1)).current;
  const [pillLayout, setPillLayout] = useState(null);
  const pillReady = showPill && !!pillLayout;
  useEffect(() => {
    if (!pillReady || !updateExpanded) return;
    Animated.timing(updIn, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [pillReady, updateExpanded, updIn]);
  useEffect(() => {
    Animated.timing(updP, {
      toValue: updateExpanded ? 0 : 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    if (!updateExpanded) {
      Animated.timing(updIn, { toValue: 1, duration: 120, useNativeDriver: false }).start();
    }
  }, [updateExpanded, updP, updIn]);
  const onPillLayout = useCallback((e) => {
    const l = e.nativeEvent.layout;
    setPillLayout((cur) =>
      cur && cur.x === l.x && cur.y === l.y && cur.width === l.width && cur.height === l.height ? cur : l
    );
  }, []);
  const updOut = useRef(new Animated.Value(0)).current;
  const exitingRef = useRef(false);
  const [exiting, setExiting] = useState(false);
  useEffect(() => {
    if (!updateBanner) {
      updOut.setValue(0);
      exitingRef.current = false;
      setExiting(false);
    }
  }, [updateBanner, updOut]);
  const handleDismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    Animated.timing(updOut, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(() => {
      onUpdateDismiss && onUpdateDismiss();
    });
  }, [updOut, onUpdateDismiss]);
  // Liquid Glass: fülváltáskor a kapszula, a cím helye és a kereső rugózva követi az új méretet, nem ugrik.
  // (A szélesség nem mehet natív szálon, ezért ezek külön értékek, nem a lapozó `position`-je.)
  const capTarget = liquid && titleW > 0 ? Math.min(titleW, width - 80 - CAPSULE_EXTRA) : 0;
  const gapTarget = rights[page] ? 16 + CAPSULE_H + 8 : 16;
  const capW = useRef(new Animated.Value(capTarget)).current;
  const searchGap = useRef(new Animated.Value(gapTarget)).current;
  const measured = useRef(false);
  useLayoutEffect(() => {
    if (!capTarget) return;
    if (!measured.current) {
      // Az első mérésnél nincs animáció, rögtön a helyére kerül.
      measured.current = true;
      capW.setValue(capTarget);
      searchGap.setValue(gapTarget);
      return;
    }
    const spring = { stiffness: 240, damping: 24, mass: 0.9, useNativeDriver: false };
    moveTo(capW, { toValue: capTarget, ...spring }).start();
    moveTo(searchGap, { toValue: gapTarget, ...spring }).start();
  }, [capTarget, gapTarget, capW, searchGap]);

  // A kereső beúszik és elhalványul; eltűnéskor addig marad a helyén, amíg ki nem fakult.
  const wantSearch = (liquid && !showPill && titleW > 0 && HEADER_SEARCH[page]) || null;
  const [shownSearch, setShownSearch] = useState(wantSearch);
  const searchVis = useRef(new Animated.Value(0)).current;
  useLayoutEffect(() => {
    if (wantSearch) {
      setShownSearch(wantSearch);
      searchVis.setValue(0);
      Animated.timing(searchVis, { toValue: 1, duration: 240, delay: 60, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      return;
    }
    Animated.timing(searchVis, { toValue: 0, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(({ finished }) => {
      if (finished) setShownSearch(null);
    });
  }, [wantSearch, searchVis]);
  // Belekattintva a fejlécbeli kereső a teljes szélességre nyílik, a többi fejlécelem közben elhalványul.
  const [searchOpen, setSearchOpen] = useState(false);
  // A margók is ezt követik, ezért JS-meghajtású.
  const openP = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(openP, { toValue: searchOpen ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [searchOpen, openP]);
  // Fülváltáskor (vagy ha a kereső eltűnik) összecsukódik és a billentyűzet is bezárul.
  const prevSearch = useRef(wantSearch);
  useEffect(() => {
    if (prevSearch.current === wantSearch) return;
    prevSearch.current = wantSearch;
    if (searchOpen) {
      Keyboard.dismiss();
      setSearchOpen(false);
    }
  }, [wantSearch, searchOpen]);
  const restOpacity = openP.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  const restTouch = searchOpen ? 'none' : 'auto';
  // Zárt helyzetből (from) a képernyő széléhez tartó margó (16).
  const expandTo = (from) => Animated.add(from, Animated.multiply(openP, Animated.subtract(16, from)));
  // A hosszabb cím se vágódjon le, amíg a kapszula még nő.
  const titleLayerW = Math.ceil(Math.max(0, ...Object.values(titleWidths))) + 2;

  const onWrapLayout = useCallback((e) => onMeasure && onMeasure(e.nativeEvent.layout.height), [onMeasure]);

  const dragY = useRef(new Animated.Value(0)).current;
  const swipeRef = useRef({ expanded: updateExpanded, collapse: onUpdateCollapse });
  swipeRef.current = { expanded: updateExpanded, collapse: onUpdateCollapse };
  const swipePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_e, g) =>
        swipeRef.current.expanded && g.dy < -6 && Math.abs(g.dy) > Math.abs(g.dx) * 1.2,
      onPanResponderGrant: () => dragY.stopAnimation(),
      onPanResponderMove: (_e, g) => dragY.setValue(Math.min(0, g.dy)),
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_e, g) => {
        const done = swipeRef.current.expanded && (g.dy < -18 || g.vy < -0.4);
        if (done && swipeRef.current.collapse) swipeRef.current.collapse();
        Animated.timing(dragY, { toValue: 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      },
      onPanResponderTerminate: () => {
        Animated.timing(dragY, { toValue: 0, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      },
    })
  ).current;

  const pillInner = showPill ? (
    <>
      <Btn style={styles.updatePillMain} onPress={onUpdatePress} activeOpacity={0.8}>
        <Ionicons name="cloud-download-outline" size={18} color="#000" />
        <View style={{ flexShrink: 1 }}>
          <Text style={styles.updatePillTitle} numberOfLines={1}>
            {T2('Új frissítés', 'New update')}
          </Text>
          {!!updLabel(updateBanner) && (
            <Text style={styles.updatePillSub} numberOfLines={1}>
              {updLabel(updateBanner)}
            </Text>
          )}
        </View>
      </Btn>
      <Btn
        style={styles.updatePillClose}
        onPress={handleDismiss}
        activeOpacity={0.7}
        hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
      >
        <Ionicons name="close" size={18} color="#222" />
      </Btn>
    </>
  ) : null;
  const bigW = width - UPD_BIG_M * 2;

  return (
    <View style={styles.headerWrap} onLayout={onWrapLayout}>
    {!liquid && <HeaderGlass />}
    {liquid && (
      // Láthatatlan mérés: a címek valódi szélessége a betűtípustól és a nyelvtől függ.
      <View pointerEvents="none" style={styles.measure}>
        {TABS.map((t) => (
          <Text
            key={`${t.key}-${tr(t.label)}`}
            style={[styles.headerTitle, styles.titleSmall]}
            onLayout={(e) => {
              const label = tr(t.label);
              const w = e.nativeEvent.layout.width;
              setTitleWidths((cur) => (cur[label] === w ? cur : { ...cur, [label]: w }));
            }}
          >
            {tr(t.label)}
          </Text>
        ))}
      </View>
    )}
    <View style={[styles.header, liquid && styles.headerLiquid]}>
      {liquid && titleW > 0 && <HeaderCapsule width={Animated.add(capW, CAPSULE_EXTRA)} opacity={restOpacity} />}
      <Animated.View pointerEvents={restTouch} style={[styles.avatarWrap, liquid && styles.avatarSmall, { opacity: restOpacity }]}>
      <Btn style={[styles.avatar, liquid && styles.avatarSmall]} onPress={onProfile} activeOpacity={0.8}>
        {user && user.avatar ? (
          <NetImage uri={user.avatar} size={42} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{((user && user.name) || '?')[0].toUpperCase()}</Text>
        )}
      </Btn>
      {/* A pötty a gombon kívül van: M3-ban a gomb overflow:hidden-es, az levágta volna a felét. */}
      {(!!updateAvail || !!boardNew) && <View pointerEvents="none" style={styles.avatarDot} />}
      </Animated.View>

      <Animated.View style={{ height: 30, flex: liquid ? 0 : 1, opacity: restOpacity }}>
      <Animated.View style={[styles.headerTitleBox, showPill && { minWidth: 92 }, liquid && { flex: 0, width: capW }]}>
        {TABS.map((t, i) => (
          <Animated.Text
            key={t.key}
            pointerEvents="none"
            numberOfLines={1}
            style={[
              styles.headerTitle,
              liquid && styles.titleSmall,
              styles.headerLayer,
              liquid && { right: undefined, width: titleLayerW },
              {
                opacity: position.interpolate({
                  inputRange: range(i),
                  outputRange: [0, 1, 0],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateX: position.interpolate({
                      inputRange: range(i),
                      outputRange: [HEADER_SLIDE, 0, -HEADER_SLIDE],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            {tr(t.label)}
          </Animated.Text>
        ))}
      </Animated.View>
      </Animated.View>

      {/* Helykitöltő: a jobb oldali gomb a sor végén marad. */}
      {/* A kis frissítés-értesítést is ez tolja a sor jobb szélére. */}
      {liquid && <View style={{ flex: 1 }} />}

      {showPill && (
        <View pointerEvents="none" style={[styles.updatePill, { opacity: 0 }]} onLayout={onPillLayout}>
          {pillInner}
        </View>
      )}

      <Animated.View pointerEvents={restTouch} style={[styles.headerRightSlot, liquid && styles.roundBig, showPill && { width: 0, marginLeft: liquid ? -8 : -12 }, liquid && !rights[page] && styles.noRight, { opacity: restOpacity }]}>
        {rights.map((node, i) =>
          node ? (
            <Animated.View
              key={TABS[i].key}
              pointerEvents={page === i ? 'auto' : 'none'}
              style={[
                styles.headerLayer,
                // A kimenő gomb akkor sem nyomódik össze, ha az új fülön nincs gomb.
                liquid && { left: undefined, width: CAPSULE_H },
                {
                  opacity: Animated.multiply(
                    position.interpolate({
                      inputRange: range(i),
                      outputRange: [0, 1, 0],
                      extrapolate: 'clamp',
                    }),
                    rightVis
                  ),
                  transform: [
                    {
                      scale: position.interpolate({
                        inputRange: range(i),
                        outputRange: [0.5, 1, 0.5],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            >
              {node}
            </Animated.View>
          ) : null
        )}
      </Animated.View>

      {showPill && !!pillLayout && (
        <Animated.View
          pointerEvents={exiting || !wantPill ? 'none' : 'auto'}
          onTouchStart={onCapsuleTouch}
          {...swipePan.panHandlers}
          style={[
            styles.updateOverlay,
            {
              left: updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_M, pillLayout.x] }),
              top: Animated.add(
                dragY,
                updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_TOP, pillLayout.y] })
              ),
              opacity: Animated.multiply(
                Animated.multiply(updIn, updOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })),
                pillVis
              ),
              width: updP.interpolate({ inputRange: [0, 1], outputRange: [bigW, pillLayout.width] }),
              height: updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_H, pillLayout.height] }),
              borderRadius: updP.interpolate({ inputRange: [0, 1], outputRange: [SQ + 8, SQ] }),
            },
          ]}
        >
          <Animated.View
            pointerEvents={updateExpanded ? 'auto' : 'none'}
            style={[
              styles.updateBig,
              {
                width: bigW,
                opacity: updP.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }),
              },
            ]}
          >
            <Btn style={styles.updateBigMain} onPress={onUpdatePress} activeOpacity={0.85}>
              <View style={styles.updateBigIcon}>
                <Ionicons name="cloud-download-outline" size={24} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.updateBigTitle} numberOfLines={1}>
                  {T2('Új frissítés érhető el', 'A new update is available')}
                </Text>
                <Text style={styles.updateBigSub} numberOfLines={1}>
                  {(updLabel(updateBanner) ? `${updLabel(updateBanner)} · ` : '') +
                    (updateBanner.kind === 'ota' ? T2('Koppints a részletekhez', 'Tap for details') : T2('Koppints a legújabb kiadáshoz', 'Tap for the latest release'))}
                </Text>
              </View>
            </Btn>
            <Btn
              style={styles.updateBigClose}
              onPress={handleDismiss}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 8 }}
            >
              <Ionicons name="close" size={22} color="#222" />
            </Btn>
          </Animated.View>
          <Animated.View
            pointerEvents={updateExpanded ? 'none' : 'auto'}
            style={[
              styles.updatePillRow,
              {
                width: pillLayout.width,
                height: pillLayout.height,
                opacity: updP.interpolate({ inputRange: [0.6, 0.95], outputRange: [0, 1], extrapolate: 'clamp' }),
              },
            ]}
          >
            {pillInner}
          </Animated.View>
        </Animated.View>
      )}
      {liquid && !showPill && !!shownSearch && titleW > 0 && (
        // Zárva a kapszula jobb szélétől a + gombig (ahol nincs gomb, a sor végéig), nyitva a teljes szélességben.
        <Animated.View
          pointerEvents={wantSearch ? 'box-none' : 'none'}
          style={[
            styles.search,
            {
              left: expandTo(Animated.add(capW, 82)),
              right: expandTo(searchGap),
              opacity: searchVis,
              transform: [{ translateX: searchVis.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
            },
          ]}
        >
          <SearchDock key={shownSearch} kind={shownSearch} compact height={CAPSULE_H} onFocusChange={setSearchOpen} />
        </Animated.View>
      )}
    </View>
    {!!notice && <Text style={sharedStyles.errorBanner}>{tr(notice)}</Text>}
    </View>
  );
});

function HeaderCapsule({ width, opacity }) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Animated.View style={[styles.capsule, { width }]}>
        <GlassPill r={CAPSULE_H / 2} />
      </Animated.View>
    </Animated.View>
  );
}

// Tömör fejléc: a görgetett tartalom nem látszik át rajta.
function HeaderGlass() {
  const wallpaper = !!useWallpaper().uri;
  // Háttérképnél a fejléc is a képet mutatja (tömören, hogy a görgetett tartalom ne üssön át).
  if (wallpaper) {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Wallpaper />
      </View>
    );
  }
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} />;
}

const styles = themedStyles(() => ({
  headerWrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, paddingTop: TOP_INSET },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    zIndex: 20,
  },
  capsule: { position: 'absolute', left: 11, top: 12, height: CAPSULE_H },
  roundBig: { width: CAPSULE_H, height: CAPSULE_H, borderRadius: CAPSULE_H / 2 },
  search: { position: 'absolute', top: 12, height: CAPSULE_H, zIndex: 5 },
  noRight: { width: 0, marginLeft: -8 },
  // A kisebb alsó térköz miatt a fejléc alatti váltó és chipek közelebb kerülnek a kapszulához.
  headerLiquid: { gap: 8, paddingBottom: 2 },
  avatarSmall: { width: 36, height: 36, borderRadius: 18 },
  titleSmall: { fontSize: 19, lineHeight: 30 },
  measure: { position: 'absolute', width: 1000, opacity: 0, alignItems: 'flex-start' },
  avatarWrap: { width: 42, height: 42 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.text, fontSize: 18, fontWeight: '800' },
  avatarImg: { width: '100%', height: '100%', borderRadius: 21 },
  avatarDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    borderColor: C.bg,
    zIndex: 3,
    elevation: 4,
  },
  updatePill: {
    flexShrink: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: SQ,
    overflow: 'hidden',
  },
  // Androidon az elevation dönti el a takarást: a pirosítás-pötty (elevation 4) áttűnt volna a fehér értesítésen, ezért az értesítés magasabban van.
  updateOverlay: {
    position: 'absolute',
    backgroundColor: '#f5f5f5',
    overflow: 'hidden',
    zIndex: 30,
    elevation: 8,
  },
  updateBig: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: UPD_BIG_H,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 6,
  },
  updateBigMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: '100%' },
  updateBigIcon: {
    width: 44,
    height: 44,
    borderRadius: SQ,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  updateBigTitle: { color: '#000', fontSize: 16, fontWeight: '800' },
  updateBigSub: { color: '#555', fontSize: 13, marginTop: 2 },
  updateBigClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  updatePillRow: { position: 'absolute', left: 0, top: 0, flexDirection: 'row', alignItems: 'center' },
  updatePillMain: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 4,
    height: '100%',
  },
  updatePillTitle: { color: '#000', fontSize: 13, fontWeight: '800' },
  updatePillSub: { color: '#555', fontSize: 11, marginTop: -1 },
  updatePillClose: {
    width: 34,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(0,0,0,0.15)',
  },
  headerTitle: { color: C.text, fontSize: 22, fontWeight: '800' },
  headerTitleBox: { flex: 1, height: 30, justifyContent: 'center' },
  headerRightSlot: { width: 40, height: 40 },
  headerLayer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
}));