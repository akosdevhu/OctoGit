import React, { useRef } from 'react';
import { View, Text, Animated, PanResponder, Dimensions, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { SWIPE_COMMIT } from '../theme/layout';
import { moveTo } from '../theme/motion';

export const WatchSwipe = React.memo(function WatchSwipe({ item, watched, onToggleWatch, onToggle, mode = 'watch', onSwipeLock, capBottom = 10, capRadius = 18, children }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const h = useRef({});
  h.current = { item, watched: !!watched, onToggleWatch: onToggle || onToggleWatch, onSwipeLock };

  const spring = () =>
    moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5 }).start();

  const finish = (dx, vx) => {
    const c = h.current;
    if (dx < -SWIPE_COMMIT || (vx < -0.9 && dx < -40)) {
      Animated.timing(x, { toValue: -widthRef.current, duration: 160, useNativeDriver: false }).start(() => {
        c.onToggleWatch && c.onToggleWatch(c.item);
        Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      });
      return;
    }
    spring();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !!h.current.onToggleWatch && g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => x.setValue(Math.min(g.dx, 0)),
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
  const capW = x.interpolate({ inputRange: [-1000, -GAP, 0], outputRange: [1000 - GAP, 0, 0], extrapolateRight: 'clamp' });
  const capOpacity = x.interpolate({ inputRange: [-40, 0], outputRange: [1, 0], extrapolate: 'clamp' });
  const capScale = x.interpolate({ inputRange: [-SWIPE_COMMIT, -SWIPE_COMMIT + 14], outputRange: [1.15, 1], extrapolate: 'clamp' });

  return (
    <View
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          sharedStyles.swipeCap,
          { right: 0, bottom: capBottom, borderRadius: capRadius, width: capW, opacity: capOpacity, backgroundColor: mode === 'star' ? 'rgba(245,158,11,0.6)' : 'rgba(59,130,246,0.6)' },
        ]}
      >
        <Animated.View style={[sharedStyles.swipeCapInner, { transform: [{ scale: capScale }] }]}>
          <Ionicons name={mode === 'star' ? 'star-outline' : watched ? 'eye-off' : 'eye'} size={22} color="#ffffff" />
          <Text style={sharedStyles.swipeCapLabel} numberOfLines={1}>
            {tr(mode === 'star' ? 'Kicsillagozás' : watched ? 'Leállítás' : 'Figyelés')}
          </Text>
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
});