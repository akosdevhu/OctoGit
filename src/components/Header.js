import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, PanResponder, Image, Easing, LayoutAnimation } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GlassBlur } from './glass/GlassBlur';
import { Btn } from './ui/Btn';
import { RoundBtn } from './ui/RoundBtn';
import { T2, tr, useLang } from '../i18n/index';
import { BlurTarget, BlurView } from '../lib/optional';
import { clamp, TABS } from '../navigation/CapsuleNav';
import { updLabel } from '../services/updates';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { TOP_INSET } from '../theme/insets';
import { moveTo } from '../theme/motion';

const HEADER_SLIDE = 16;

const UPD_BIG_M = 12;

const UPD_BIG_TOP = 6;

const UPD_BIG_H = 78;

export const Header = React.memo(function Header({
  position,
  scrollXJS,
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
  blurTarget,
  onCapsuleTouch,
}) {
  useLang();
  const range = (i) => [i - 1, i, i + 1];

  const [page, setPage] = useState(0);
  useEffect(() => {
    let cur = 0;
    const id = scrollXJS.addListener(({ value }) => {
      const next = clamp(Math.round(value / width), 0, TABS.length - 1);
      if (next !== cur) {
        cur = next;
        setPage(next);
      }
    });
    return () => scrollXJS.removeListener(id);
  }, [scrollXJS, width]);

  const rights = useMemo(
    () => [
      null,
      <RoundBtn icon="add" onPress={onAdd} />,
      <RoundBtn icon="checkmark-done-outline" onPress={onMarkAll} />,
      null,
    ],
    [onMarkAll, onAdd]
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
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch (e) {}
      setMounted(true);
      Animated.timing(pillVis, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    } else {
      Animated.timing(pillVis, { toValue: 0, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(({ finished }) => {
        if (!finished) return;
        try {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        } catch (e) {}
        setMounted(false);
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
    moveTo(updIn, { toValue: 1, stiffness: 150, damping: 17, mass: 1, useNativeDriver: false }).start();
  }, [pillReady, updateExpanded, updIn]);
  useEffect(() => {
    moveTo(updP, {
      toValue: updateExpanded ? 0 : 1,
      stiffness: 190,
      damping: 21,
      mass: 1,
      useNativeDriver: false,
    }).start();
    if (!updateExpanded) {
      moveTo(updIn, { toValue: 1, stiffness: 200, damping: 24, mass: 1, useNativeDriver: false }).start();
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
    Animated.timing(updOut, { toValue: 1, duration: 320, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: false }).start(() => {
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch (e) {}
      onUpdateDismiss && onUpdateDismiss();
    });
  }, [updOut, onUpdateDismiss]);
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
        moveTo(dragY, { toValue: 0, stiffness: 220, damping: 22, mass: 1, useNativeDriver: false }).start();
      },
      onPanResponderTerminate: () => {
        moveTo(dragY, { toValue: 0, stiffness: 220, damping: 22, mass: 1, useNativeDriver: false }).start();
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
    <HeaderGlass target={blurTarget} />
    <View style={styles.header}>
      <Btn style={styles.avatar} onPress={onProfile} activeOpacity={0.8}>
        {user && user.avatar ? (
          <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
        ) : (
          <Text style={styles.avatarText}>{((user && user.name) || '?')[0].toUpperCase()}</Text>
        )}
        {(!!updateAvail || !!boardNew) && <View pointerEvents="none" style={styles.avatarDot} />}
      </Btn>

      <View style={[styles.headerTitleBox, showPill && { minWidth: 92 }]}>
        {TABS.map((t, i) => (
          <Animated.Text
            key={t.key}
            pointerEvents="none"
            numberOfLines={1}
            style={[
              styles.headerTitle,
              styles.headerLayer,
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
      </View>

      {showPill && (
        <View pointerEvents="none" style={[styles.updatePill, { opacity: 0 }]} onLayout={onPillLayout}>
          {pillInner}
        </View>
      )}

      <View style={[styles.headerRightSlot, showPill && { width: 0 }]}>
        {rights.map((node, i) =>
          node ? (
            <Animated.View
              key={TABS[i].key}
              pointerEvents={page === i ? 'auto' : 'none'}
              style={[
                styles.headerLayer,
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
      </View>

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
                Animated.add(
                Animated.add(
                  updP.interpolate({ inputRange: [0, 1], outputRange: [UPD_BIG_TOP, pillLayout.y] }),
                  updIn.interpolate({ inputRange: [0, 1], outputRange: [-(UPD_BIG_H + 36), 0] })
                ),
                Animated.multiply(updOut, updP.interpolate({ inputRange: [0, 1], outputRange: [-(UPD_BIG_H + 36), -14] }))
                )
              ),
              opacity: Animated.multiply(
                Animated.multiply(
                  updIn.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
                  updOut.interpolate({ inputRange: [0, 0.85], outputRange: [1, 0], extrapolate: 'clamp' })
                ),
                pillVis
              ),
              transform: [
                {
                  scale: Animated.multiply(
                    updIn.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1], extrapolate: 'clamp' }),
                    Animated.multiply(
                      updOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }),
                      pillVis.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] })
                    )
                  ),
                },
              ],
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
                opacity: Animated.multiply(
                  updP.interpolate({ inputRange: [0, 0.3], outputRange: [1, 0], extrapolate: 'clamp' }),
                  updIn.interpolate({ inputRange: [0.35, 0.9], outputRange: [0, 1], extrapolate: 'clamp' })
                ),
                transform: [
                  { translateY: updP.interpolate({ inputRange: [0, 0.3], outputRange: [0, -6], extrapolate: 'clamp' }) },
                ],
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
    </View>
    {!!notice && <Text style={sharedStyles.errorBanner}>{tr(notice)}</Text>}
    </View>
  );
});

export function HeaderBlurSource({ targetRef, children }) {
  return BlurTarget ? (
    <BlurTarget ref={targetRef} style={sharedStyles.flex}>
      {children}
    </BlurTarget>
  ) : (
    <View style={sharedStyles.flex}>{children}</View>
  );
}

function HeaderGlass({ target }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.headerGlass, { backgroundColor: BlurView ? 'rgba(18,18,18,0.18)' : 'rgba(0,0,0,0.82)' }]}
    >
      <GlassBlur r={0} target={target} intensity={100} />
    </View>
  );
}

const styles = StyleSheet.create({
  headerWrap: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, paddingTop: TOP_INSET },
  headerGlass: { overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    zIndex: 20,
  },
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
  updateOverlay: {
    position: 'absolute',
    backgroundColor: '#f5f5f5',
    overflow: 'hidden',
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
});
