import React, { useState, useRef, useEffect } from 'react';
import { Text, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from './ui/Btn';
import { tr } from '../i18n/index';
import { C, GLASS, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { moveTo } from '../theme/motion';
import { themedStyles } from '../theme/theme';

export const StarButton = React.memo(function StarButton({ starred, onPress, style }) {
  const on = useRef(new Animated.Value(starred ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  const [wOff, setWOff] = useState(0);
  const [wOn, setWOn] = useState(0);
  const labelOff = tr('Csillag');
  const labelOn = tr('Csillagozva');
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    moveTo(on, { toValue: starred ? 1 : 0, stiffness: 190, damping: 20, mass: 0.9, useNativeDriver: false }).start();
    pop.setValue(starred ? 0.5 : 1.3);
    moveTo(pop, { toValue: 1, stiffness: 230, damping: 8, mass: 0.8, useNativeDriver: true }).start();
  }, [starred]);
  const ready = wOff > 0 && wOn > 0;
  const hidden = { position: 'absolute', opacity: 0, left: 0, top: 0, flexShrink: 0 };
  const spin = pop.interpolate({ inputRange: [0.5, 1, 1.3], outputRange: ['-40deg', '0deg', '18deg'] });
  const col = ic('star-outline');
  return (
    <Btn style={[styles.starBtn, style]} onPress={onPress} activeOpacity={0.8}>
      <Animated.View pointerEvents="none" style={[styles.starFill, { opacity: on }]} />
      <Animated.View style={{ width: 15, height: 15, transform: [{ scale: pop }, { rotate: spin }] }}>
        <Animated.View style={{ position: 'absolute', opacity: on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
          <Ionicons name="star-outline" size={15} color={col} />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', opacity: on }}>
          <Ionicons name="star" size={15} color={col} />
        </Animated.View>
      </Animated.View>
      {ready ? (
        <Animated.View style={{ height: 16, justifyContent: 'center', width: on.interpolate({ inputRange: [0, 1], outputRange: [wOff, wOn] }) }}>
          <Animated.Text
            numberOfLines={1}
            style={[styles.starBtnText, { position: 'absolute', opacity: on.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
          >
            {labelOff}
          </Animated.Text>
          <Animated.Text numberOfLines={1} style={[styles.starBtnText, { position: 'absolute', opacity: on }]}>
            {labelOn}
          </Animated.Text>
        </Animated.View>
      ) : (
        <Text style={styles.starBtnText}>{starred ? labelOn : labelOff}</Text>
      )}
      <Text
        key={`a${labelOff}`}
        pointerEvents="none"
        numberOfLines={1}
        style={[styles.starBtnText, hidden]}
        onLayout={(e) => setWOff(Math.ceil(e.nativeEvent.layout.width))}
      >
        {labelOff}
      </Text>
      <Text
        key={`b${labelOn}`}
        pointerEvents="none"
        numberOfLines={1}
        style={[styles.starBtnText, hidden]}
        onLayout={(e) => setWOn(Math.ceil(e.nativeEvent.layout.width))}
      >
        {labelOn}
      </Text>
    </Btn>
  );
});

const styles = themedStyles(() => ({
  starBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.btn,
    ...GLASS,
    borderRadius: SQ,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  starFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: SQ, backgroundColor: C.btnHi },
  starBtnText: { color: C.text, fontSize: 12, fontWeight: '700' },
}));
