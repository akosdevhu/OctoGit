import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  FlatList,
  StyleSheet,
  Platform,
  Pressable,
  Animated,
  PanResponder,
  RefreshControl,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';const PULL_TRIGGER = 46;
import { themedStyles } from '../theme/theme';
import { BounceScroll } from './glass/BounceScroll';
import { ScrollThumb } from './ScrollThumb';

const PULL_TRIGGER_IOS = 70;

const PULL_MIN_SHOW = 700;

const PULL_EXIT_DELAY = 120;

const PULL_TOP_SLACK = 12;

const PULL_CHIP_FROM = 700;

const PULL_D = 36;

const PULL_RING_R = 9;

const PULL_RING_C = 2 * Math.PI * PULL_RING_R;

const pullResist = (d) => 120 * (1 - Math.exp(-d / 170));

const AnimatedRing = Animated.createAnimatedComponent(Circle);

const PULL_REST = 10;

function PullIndicator({ pull, out, spin, top = 0 }) {
  const rot = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!spin) return undefined;
    rot.setValue(0);
    const loop = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 760, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [spin]); // eslint-disable-line react-hooks/exhaustive-deps
  const arc = pull.interpolate({ inputRange: [0, 1], outputRange: [PULL_RING_C * 0.92, PULL_RING_C * 0.34], extrapolate: 'clamp' });
  const stroke = pull.interpolate({ inputRange: [0.55, 1], outputRange: ['rgba(255,255,255,0.45)', C.accent], extrapolate: 'clamp' });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pullWrap,
        { top },
        {
          opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
          transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) }],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.pullDisc,
          {
            opacity: pull.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
            transform: [
              { translateY: pull.interpolate({ inputRange: [0, 1, 1.3], outputRange: [-PULL_D, PULL_REST, PULL_REST + 6], extrapolate: 'clamp' }) },
              { scale: pull.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1], extrapolate: 'clamp' }) },
              { rotate: pull.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '200deg'], extrapolate: 'clamp' }) },
            ],
          },
        ]}
      >
        <Animated.View style={{ transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
          <Svg width={PULL_D} height={PULL_D} viewBox={`0 0 ${PULL_D} ${PULL_D}`}>
            <Circle cx={PULL_D / 2} cy={PULL_D / 2} r={PULL_RING_R} stroke="rgba(255,255,255,0.1)" strokeWidth={2} fill="none" />
            <AnimatedRing
              cx={PULL_D / 2}
              cy={PULL_D / 2}
              r={PULL_RING_R}
              stroke={stroke}
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${PULL_RING_C} ${PULL_RING_C}`}
              strokeDashoffset={arc}
              transform={`rotate(-90 ${PULL_D / 2} ${PULL_D / 2})`}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export const PullScroll = React.forwardRef(function PullScroll({ refreshing, onRefresh, onScroll, children, style, pullDisabled, chipInset = 14, topInset = 0, chipLift = 0, scrollAnim, ...rest }, ref) {
  const ios = Platform.OS === 'ios';
  const pull = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  const [local, setLocal] = useState(false);
  const [hold, setHold] = useState(false);
  const busy = refreshing !== undefined ? !!refreshing : local;
  const spin = busy || hold;
  const spinRef = useRef(false);
  spinRef.current = spin;
  const hRef = useRef({});
  hRef.current = { onRefresh, refreshing, disabled: !!pullDisabled };
  const scrollY = useRef(0);
  const lastY = useRef(0);
  const inner = useRef(null);
  const bar = useRef(null);
  // Saját görgetősáv ott, ahol eddig a rendszeré látszott.
  const withBar = !rest.horizontal && rest.showsVerticalScrollIndicator !== false;
  const chipA = useRef(new Animated.Value(0)).current;
  const chipRef = useRef(false);
  const chipTimer = useRef(null);
  const [chipOn, setChipOn] = useState(false);
  const dragVal = useRef(0);
  const lockAt = useRef(0);
  const holdTimer = useRef(null);
  const alive = useRef(true);
  const wasSpin = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(holdTimer.current);
      clearTimeout(chipTimer.current);
    };
  }, []);

  const trigger = () => {
    const h = hRef.current;
    if (!h.onRefresh || h.disabled || spinRef.current) return;
    setHold(true);
    clearTimeout(holdTimer.current);
    holdTimer.current = setTimeout(() => alive.current && setHold(false), PULL_MIN_SHOW);
    let r;
    try {
      r = h.onRefresh();
    } catch (e) {
      r = null;
    }
    if (h.refreshing === undefined) {
      setLocal(true);
      Promise.resolve(r)
        .catch(() => {})
        .then(() => alive.current && setLocal(false));
    }
  };
  const triggerRef = useRef(trigger);
  triggerRef.current = trigger;

  useEffect(() => {
    if (spin) {
      wasSpin.current = true;
      out.stopAnimation();
      out.setValue(0);
      Animated.timing(pull, { toValue: 1, duration: 160, useNativeDriver: false }).start();
    }
    if (wasSpin.current) {
      wasSpin.current = false;
      lockAt.current = Date.now();
      dragVal.current = 0;
      Animated.timing(out, { toValue: 1, duration: 220, delay: PULL_EXIT_DELAY, useNativeDriver: true }).start(({ finished }) => {
        if (finished) {
          pull.setValue(0);
          out.setValue(0);
        }
      });
    }
    return undefined;
  }, [spin]); // eslint-disable-line react-hooks/exhaustive-deps

  const showChip = (v) => {
    if (chipRef.current === v) return;
    chipRef.current = v;
    setChipOn(v);
    Animated.timing(chipA, { toValue: v ? 1 : 0, duration: 160, useNativeDriver: true }).start();
  };
  const refreshNow = () => {
    showChip(false);
    const n = inner.current;
    if (n && n.scrollToOffset) n.scrollToOffset({ offset: 0, animated: true });
    else if (n && n.scrollTo) n.scrollTo({ y: 0, animated: true });
    setTimeout(() => alive.current && triggerRef.current(), 380);
  };
  const setRefs = useCallback(
    (node) => {
      inner.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref]
  );

  const handleScroll = (e) => {
    const y = e.nativeEvent.contentOffset.y;
    scrollY.current = y;
    if (bar.current) bar.current.update(e.nativeEvent);
    const dy = y - lastY.current;
    lastY.current = y;
    if (y > PULL_CHIP_FROM && dy < -4 && !spinRef.current) {
      showChip(true);
      clearTimeout(chipTimer.current);
      chipTimer.current = setTimeout(() => alive.current && showChip(false), 4000);
    } else if (y <= PULL_CHIP_FROM || dy > 6) {
      showChip(false);
    }
    if (ios && !spinRef.current) {
      if (lockAt.current) {
        if (y >= -1 || Date.now() - lockAt.current > 900) lockAt.current = 0;
      } else {
        pull.setValue(Math.max(0, Math.min(1.3, -y / PULL_TRIGGER_IOS)));
      }
    }
    if (onScroll) onScroll(e);
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !ios && !(bar.current && bar.current.dragging()) && !!hRef.current.onRefresh && !hRef.current.disabled && !spinRef.current && scrollY.current <= PULL_TOP_SLACK && g.dy > 8 && g.dy > Math.abs(g.dx) * 1.6,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        pan.base = g.dy;
        lockAt.current = 0;
      },
      onPanResponderMove: (_, g) => {
        const d = pullResist(Math.max(0, g.dy - (pan.base || 0)));
        dragVal.current = d;
        pull.setValue(Math.min(1.3, d / PULL_TRIGGER));
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    })
  ).current;
  const finish = () => {
    if (dragVal.current >= PULL_TRIGGER && !spinRef.current) {
      triggerRef.current();
    } else if (!spinRef.current) {
      Animated.timing(pull, { toValue: 0, duration: 220, useNativeDriver: false }).start();
      dragVal.current = 0;
    }
  };

  // scrollAnim: a görgetés helye natív meghajtással kerül ebbe az értékbe (a ráépülő animáció képkockára követi az ujjat).
  const scrollRef = useRef(handleScroll);
  scrollRef.current = handleScroll;
  const animEvent = React.useMemo(
    () => scrollAnim && Animated.event([{ nativeEvent: { contentOffset: { y: scrollAnim } } }], { useNativeDriver: true, listener: (e) => scrollRef.current(e) }),
    [scrollAnim]
  );

  // Ha `data` van megadva, FlatList (virtualizált lista) renderel, különben ScrollView.
  const Scroller = rest.data ? FlatList : scrollAnim ? Animated.ScrollView : ScrollView;
  const ccs = [rest.contentContainerStyle, topInset ? { paddingTop: topInset } : null];
  const sInsets = topInset ? { top: topInset } : undefined;
  // A sáv a fejléc alatt kezdődik és a lebegő alsó sáv fölött ér véget (a tartalom belső margói szerint).
  const pad = StyleSheet.flatten(ccs) || {};
  const thumb = withBar && (
    <ScrollThumb
      ref={bar}
      top={Math.max(4, Math.min(220, pad.paddingTop || 0))}
      bottom={Math.max(4, Math.min(130, pad.paddingBottom || 0))}
      seek={(y) => {
        const n = inner.current;
        if (n && n.scrollToOffset) n.scrollToOffset({ offset: y, animated: false });
        else if (n && n.scrollTo) n.scrollTo({ y, animated: false });
      }}
    />
  );
  if (!onRefresh) {
    const plain = (
      <BounceScroll
        as={Scroller}
        ref={setRefs}
        {...rest}
        contentContainerStyle={ccs}
        scrollIndicatorInsets={sInsets}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={rest.scrollEventThrottle || 16}
        onScroll={(e) => {
          if (bar.current) bar.current.update(e.nativeEvent);
          if (onScroll) onScroll(e);
        }}
      >
        {children}
      </BounceScroll>
    );
    if (!withBar) return plain;
    return (
      <View style={[sharedStyles.flex, style]}>
        {plain}
        {thumb}
      </View>
    );
  }
  const sv = (
    <BounceScroll
      as={Scroller}
      ref={setRefs}
      // Fent a frissítő-húzás kezeli az ujjat (lentebb); ott a többi témában sem nyúlik a lista.
      noTopDrag={!ios && !pullDisabled && !spin}
      style={sharedStyles.flex}
      {...rest}
      contentContainerStyle={ccs}
      scrollIndicatorInsets={sInsets}
      onScroll={animEvent || handleScroll}
      showsVerticalScrollIndicator={false}
      // iOS-en a húzás-jelzőhöz 16 ms kell; Androidon csak a "Frissítés" gomb figyeli a görgetést, ott ritkább esemény elég.
      scrollEventThrottle={rest.scrollEventThrottle || (ios || scrollAnim || withBar ? 16 : 48)}
      refreshControl={
        ios ? <RefreshControl refreshing={spin} onRefresh={() => triggerRef.current()} tintColor="transparent" colors={['transparent']} progressBackgroundColor="transparent" /> : undefined
      }
    >
      {children}
    </BounceScroll>
  );
  return (
    <View style={[sharedStyles.flex, style, { overflow: 'hidden' }]} {...(ios ? {} : pan.panHandlers)}>
      {sv}
      {thumb}
      <PullIndicator pull={pull} out={out} spin={spin} top={topInset} />
      <Animated.View
        pointerEvents={chipOn ? 'auto' : 'none'}
        style={[
          styles.pullChipWrap,
          { paddingRight: chipInset, marginTop: topInset - chipLift },
          { opacity: chipA, transform: [{ translateY: chipA.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] },
        ]}
      >
        <Pressable onPress={refreshNow} style={({ pressed }) => [styles.pullChip, pressed && { opacity: 0.7 }]}>
          <Ionicons name="arrow-up" size={13} color={C.soft} />
          <Text style={styles.pullChipText}>{T2('Frissítés', 'Refresh')}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const styles = themedStyles(() => ({
  pullWrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 10, elevation: 10 },
  pullDisc: {
    width: PULL_D,
    height: PULL_D,
    borderRadius: PULL_D / 2,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pullChipWrap: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'flex-end', zIndex: 9, elevation: 9 },
  pullChip: {
    height: 30,
    borderRadius: 15,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  pullChipText: { color: C.soft, fontSize: 12.5, fontWeight: '600', marginLeft: 5 },
}));