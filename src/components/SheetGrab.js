import React, { useRef, useEffect } from 'react';
import { View, Animated, PanResponder, Dimensions, Easing } from 'react-native';
import { C } from '../theme/colors';
import { moveTo } from '../theme/motion';

export function useSheetDrag(onClose, visible = true) {
  const y = useRef(new Animated.Value(0)).current;
  const cb = useRef(onClose);
  cb.current = onClose;
  const H = Dimensions.get('window').height;
  useEffect(() => {
    if (visible) y.setValue(0);
  }, [visible, y]);
  const back = () => moveTo(y, { toValue: 0, stiffness: 300, damping: 26, mass: 0.8, useNativeDriver: true }).start();
  const mk = (grabNow) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!grabNow,
      onMoveShouldSetPanResponder: (_, g) => (grabNow ? g.dy !== 0 : g.dy > 6 && g.dy > Math.abs(g.dx) * 1.2),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : g.dy * 0.15),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 120 || g.vy > 0.8) {
          Animated.timing(y, { toValue: H, duration: 190, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
            cb.current && cb.current();
            setTimeout(() => y.setValue(0), 450);
          });
        } else {
          back();
        }
      },
      onPanResponderTerminate: back,
    });
  const pan = useRef(mk(false)).current;
  const grab = useRef(mk(true)).current;
  const dim = y.interpolate({ inputRange: [0, H * 0.6], outputRange: [1, 0.35], extrapolate: 'clamp' });
  return { y, pan, grab, dim };
}

export function SheetGrab({ drag }) {
  return (
    <View {...drag.grab.panHandlers} style={{ alignSelf: 'stretch', alignItems: 'center', paddingTop: 14, paddingBottom: 14, marginTop: -14, marginBottom: 2 }}>
      <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: C.grayHi }} />
    </View>
  );
}
