import React, { useRef } from 'react';
import { View, Text, Animated, PanResponder, Dimensions, LayoutAnimation } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { sharedStyles } from '../styles/shared';
import { SWIPE_COMMIT } from '../theme/layout';
import { moveTo } from '../theme/motion';

// Balról jobbra húzással eltüntethető kártya (pl. a főoldali OctoWrapped értesítés).
// A húzás közben a kártya mögött színes sáv nő ki, elég messzire húzva a kártya kicsúszik, és meghívódik az onDismiss.
//   onDismiss   : a törlés megerősítésekor hívódik (a kártya ilyenkor már kicsúszott)
//   onSwipeLock : húzás alatt true, utána false (hogy a lista közben ne görögjön)
//   radius      : a kártya lekerekítése (a háttérsáv ehhez igazodik)
export function SwipeDismiss({ children, onDismiss, onSwipeLock, label, icon = 'trash', color = 'rgba(220,60,60,0.6)', radius = 16, style }) {
  const x = useRef(new Animated.Value(0)).current;
  const widthRef = useRef(Dimensions.get('window').width);
  const h = useRef({});
  h.current = { onDismiss, onSwipeLock };

  const spring = () =>
    moveTo(x, { toValue: 0, useNativeDriver: false, speed: 22, bounciness: 6, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5 }).start();

  const finish = (dx, vx) => {
    if (dx > SWIPE_COMMIT || (vx > 0.9 && dx > 40)) {
      Animated.timing(x, { toValue: widthRef.current, duration: 180, useNativeDriver: false }).start(() => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        h.current.onDismiss && h.current.onDismiss();
        x.setValue(0);
      });
      return;
    }
    spring();
  };

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.3,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        x.stopAnimation();
        h.current.onSwipeLock && h.current.onSwipeLock(true);
      },
      onPanResponderMove: (_, g) => x.setValue(Math.max(g.dx, 0)),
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
  const capW = x.interpolate({ inputRange: [0, GAP, 1000], outputRange: [0, 0, 1000 - GAP], extrapolateLeft: 'clamp' });
  const capOpacity = x.interpolate({ inputRange: [0, 40], outputRange: [0, 1], extrapolate: 'clamp' });
  const capScale = x.interpolate({ inputRange: [SWIPE_COMMIT - 14, SWIPE_COMMIT], outputRange: [1, 1.15], extrapolate: 'clamp' });

  return (
    <View
      style={style}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[sharedStyles.swipeCap, { left: 0, width: capW, opacity: capOpacity, borderRadius: radius, backgroundColor: color }]}
      >
        <Animated.View style={[sharedStyles.swipeCapInner, { transform: [{ scale: capScale }] }]}>
          <Ionicons name={icon} size={22} color="#ffffff" />
          {!!label && <Text style={sharedStyles.swipeCapLabel} numberOfLines={1}>{label}</Text>}
        </Animated.View>
      </Animated.View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}
