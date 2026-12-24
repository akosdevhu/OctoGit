import React, { useRef } from 'react';
import { View, Text, Animated, PanResponder, Dimensions, Easing, LayoutAnimation } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { AText } from '../i18n/hooks';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic, REASON_ICON } from '../theme/icons';
import { SWIPE_COMMIT } from '../theme/layout';
import { moveTo } from '../theme/motion';
import { alpha, noBorders, themedStyles } from '../theme/theme';
import { useGo } from '../navigation/ghNav';
import { GlassCard } from './glass/GlassCard';

export const NotifCard = React.memo(function NotifCard({ n, onPress, onDone, done, keepOnToggle, onToggleImportant, important, onSwipeLock }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const go = useGo();
  const [repoOwner, repoName] = String(n.repo || '').split('/');
  const h = useRef({});
  const canDone = !!onDone && (!!done || !important);
  h.current = { n, onDone, keepOnToggle, onToggleImportant, onSwipeLock, done: !!done, canDone, canStar: !!onToggleImportant };

  const spring = () =>
    moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5 }).start();

  const finish = (dx, vx) => {
    const c = h.current;
    if (c.canDone && (dx > SWIPE_COMMIT || (vx > 0.9 && dx > 40))) {
      if (c.keepOnToggle) {
        c.onDone(c.n, !c.done);
        spring();
        return;
      }
      Animated.timing(x, { toValue: widthRef.current, duration: 160, useNativeDriver: false }).start(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        c.onDone(c.n, !c.done);
        x.setValue(0);
      });
      return;
    }
    if (c.canStar && (dx < -SWIPE_COMMIT || (vx < -0.9 && dx < -40))) {
      const w = widthRef.current;
      Animated.timing(x, { toValue: -w, duration: 160, useNativeDriver: false }).start(() => {
        c.onToggleImportant(c.n);
        Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      });
      return;
    }
    spring();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > 8 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.3 &&
        (g.dx > 0 ? h.current.canDone : h.current.canStar),
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => {
        let dx = g.dx;
        if (!h.current.canDone) dx = Math.min(dx, 0);
        if (!h.current.canStar) dx = Math.max(dx, 0);
        x.setValue(dx);
      },
      onPanResponderRelease: (_, g) => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        finish(g.dx, g.vx);
      },
      onPanResponderTerminate: () => {
        h.current.onSwipeLock && h.current.onSwipeLock(false);
        spring();
      },
    })
  ).current;

  const GAP = 6;
  const readW = x.interpolate({ inputRange: [0, GAP, 1000], outputRange: [0, 0, 1000 - GAP], extrapolateLeft: 'clamp' });
  const starW = x.interpolate({ inputRange: [-1000, -GAP, 0], outputRange: [1000 - GAP, 0, 0], extrapolateRight: 'clamp' });
  const readOpacity = x.interpolate({ inputRange: [0, 40], outputRange: [0, 1], extrapolate: 'clamp' });
  const starOpacity = x.interpolate({ inputRange: [-40, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const readScale = x.interpolate({ inputRange: [SWIPE_COMMIT - 14, SWIPE_COMMIT], outputRange: [1, 1.15], extrapolate: 'clamp' });
  const starScale = x.interpolate({ inputRange: [-SWIPE_COMMIT, -SWIPE_COMMIT + 14], outputRange: [1.15, 1], extrapolate: 'clamp' });

  return (
    <View
      style={{ marginBottom: 6 }}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[sharedStyles.swipeCap, { left: 0, width: readW, opacity: readOpacity, backgroundColor: 'rgba(22,163,74,0.6)' }]}
      >
        <Animated.View style={[sharedStyles.swipeCapInner, { transform: [{ scale: readScale }] }]}>
          <Ionicons name={done ? 'arrow-undo' : 'checkmark-circle'} size={22} color="#ffffff" />
          <Text style={sharedStyles.swipeCapLabel} numberOfLines={1}>{tr(done ? 'Visszaállítás' : 'Kész')}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[sharedStyles.swipeCap, { right: 0, width: starW, opacity: starOpacity, backgroundColor: 'rgba(245,158,11,0.6)' }]}
      >
        <Animated.View style={[sharedStyles.swipeCapInner, { transform: [{ scale: starScale }] }]}>
          <Ionicons name={important ? 'star-outline' : 'star'} size={21} color="#ffffff" />
          <Text style={sharedStyles.swipeCapLabel} numberOfLines={1}>{tr(important ? 'Nem fontos' : 'Fontos')}</Text>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <GlassCard as={Btn}
          style={[sharedStyles.card, { marginBottom: 0 }, important && (noBorders() ? { backgroundColor: alpha('#e6b422', 0.16) } : { borderColor: '#6b531a' }), !!done && { opacity: 0.7 }]}
          onPress={() => onPress(n)}
          activeOpacity={0.8}
        >
          <View style={sharedStyles.cardIcon}>
            <Ionicons
              name={REASON_ICON[n.reason] || 'notifications-outline'}
              size={18}
              color={ic(REASON_ICON[n.reason] || 'notifications-outline')}
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={sharedStyles.rowCenter}>
              <Text style={[sharedStyles.cardOwner, { flex: 1 }]} numberOfLines={1}>
                {repoName ? (
                  <>
                    <Text onPress={go.user(repoOwner)}>{repoOwner}</Text>
                    /
                    <Text onPress={go.repo(repoOwner, repoName)}>{repoName}</Text>
                  </>
                ) : (
                  n.repo
                )}
              </Text>
              {!!important && <Ionicons name="star" size={14} color={C.orange} style={{ marginRight: 6 }} />}
              {n.unread && <View style={styles.unreadDot} />}
            </View>
            <AText style={[sharedStyles.cardTitle, !n.unread && { fontWeight: '400' }]} numberOfLines={2}>{n.title}</AText>
            <View style={sharedStyles.metaRow}>
              <Text style={[sharedStyles.metaText, { color: C.soft, fontWeight: n.unread ? '700' : '400' }]}>{tr(n.meta)}</Text>
              <Text style={sharedStyles.metaText}>{tr(n.time)}</Text>
            </View>
          </View>
        </GlassCard>
      </Animated.View>
    </View>
  );
});

const styles = themedStyles(() => ({
  unreadDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: C.text,
    marginLeft: 6,
  },
}));