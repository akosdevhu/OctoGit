import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, View, StyleSheet } from 'react-native';
import { moveTo } from '../theme/motion';

// Saját görgetősáv, minden témában ugyanaz: vékony, lekerekített csík, görgetéskor megjelenik, nyugalomban eltűnik,
// megfogva kiszélesedik és húzható. Az update() kapja az onScroll eseményt, a seek(y) görgeti a listát.
const MIN_H = 44;
const HIDE_MS = 1800; // ennyi ideig lehet még megfogni görgetés után
const TOUCH_W = 36; // ujjal is eltalálható sáv

export const ScrollThumb = React.forwardRef(function ScrollThumb({ top = 0, bottom = 0, seek }, ref) {
  const opacity = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false); // eltűnve nem foghatja el a koppintásokat
  const grow = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(0)).current;
  const [thumbH, setThumbH] = useState(0);
  const m = useRef({ offset: 0, range: 0, travel: 0, h: 0, drag: false, level: 0, timer: null, start: 0, last: null }).current;
  const track = useRef(0);
  const seekRef = useRef(seek);
  seekRef.current = seek;

  // A vastagság a téma mozgásával változik: rugózva, rugózás nélkül, vagy Material 3 lassulással.
  // 0 = nyugalom, 0.3 = görgetés közben, 1 = megfogva.
  const level = (to) => {
    if (m.level === to) return;
    m.level = to;
    moveTo(grow, { toValue: to, speed: 14, bounciness: 14, duration: 180, useNativeDriver: false }).start();
  };
  const fade = (to, done) => Animated.timing(opacity, { toValue: to, duration: to ? 120 : 350, easing: Easing.out(Easing.quad), useNativeDriver: false }).start(done);
  const dimLater = () => {
    clearTimeout(m.timer);
    m.timer = setTimeout(() => {
      if (m.drag) return;
      level(0);
      fade(0, ({ finished }) => finished && setShown(false));
    }, HIDE_MS);
  };
  const show = () => {
    if (!m.drag) level(0.3);
    setShown(true);
    fade(1);
    dimLater();
  };

  const measure = (e) => {
    const { contentOffset, contentSize, layoutMeasurement } = e;
    const len = layoutMeasurement.height - top - bottom;
    const range = contentSize.height - layoutMeasurement.height;
    // Alig görgethető tartalomnál nincs sáv.
    if (range < 80 || len < MIN_H * 2) return false;
    const h = Math.round(Math.max(MIN_H, (len * layoutMeasurement.height) / contentSize.height));
    m.range = range;
    m.travel = len - h;
    m.offset = Math.max(0, Math.min(range, contentOffset.y));
    if (Math.abs(h - m.h) > 1) {
      m.h = h;
      setThumbH(h);
    }
    y.setValue((m.offset / range) * m.travel);
    return true;
  };

  useImperativeHandle(ref, () => ({
    update: (event) => {
      if (measure(event) && Math.abs(event.contentOffset.y - (m.last ?? 0)) > 1) show();
      m.last = event.contentOffset.y;
    },
    dragging: () => m.drag,
  }));

  useEffect(() => () => clearTimeout(m.timer), [m]);

  const release = () => {
    m.drag = false;
    level(0.3);
    dimLater();
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        m.drag = true;
        m.start = m.offset;
        clearTimeout(m.timer);
        fade(1);
        level(1);
      },
      onPanResponderMove: (_, g) => {
        if (m.travel <= 0) return;
        const next = Math.max(0, Math.min(m.range, m.start + (g.dy * m.range) / m.travel));
        y.setValue((next / m.range) * m.travel); // a csík azonnal követi az ujjat
        seekRef.current(next);
      },
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    })
  ).current;

  return (
    <View pointerEvents="box-none" style={[styles.track, { top, bottom }]} onLayout={(e) => (track.current = e.nativeEvent.layout.height)}>
      {thumbH > 0 && (
        <Animated.View collapsable={false} pointerEvents={shown ? 'auto' : 'none'} style={[styles.touch, { height: thumbH, opacity, transform: [{ translateY: y }] }]} {...pan.panHandlers}>
          <Animated.View style={[styles.thumb, { width: grow.interpolate({ inputRange: [0, 1], outputRange: [4, 8] }) }]}>
            <View style={styles.core} />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
});

// Sima StyleSheet: szándékosan nem függ a témától. A sötét szegély világos tartalom fölött is láthatóvá teszi.
const styles = StyleSheet.create({
  track: { position: 'absolute', right: 0, width: TOUCH_W, zIndex: 8, elevation: 8 },
  touch: { position: 'absolute', top: 0, right: 0, width: TOUCH_W, alignItems: 'flex-end', paddingRight: 3 },
  thumb: { flex: 1, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.35)', padding: 0.5 },
  core: { flex: 1, borderRadius: 6, backgroundColor: '#ffffff' },
});
