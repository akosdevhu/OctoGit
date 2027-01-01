import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, useWindowDimensions } from 'react-native';
import { Btn } from '../ui/Btn';
import { Chips } from '../ui/Chips';
import { FluidSwitch } from '../ui/FluidSwitch';
import { T2 } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { isM3, useLook } from '../../theme/theme';
import { REPO_FILTERS } from '../../data/mock';
import { Card, DialogSample, HeaderSample, NavSample, Search, Selector, SheetSample } from './LivePreview';

const noop = () => {};
const HEIGHT = 92;
const TALL = { sheet: 120, dialog: 112 };

// A mozgás nem látszik állóképen: a kijelölő magától ide-oda jár a kit jellegével.
function MotionSample() {
  const look = useLook();
  const m3 = isM3('motion');
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let to = 0;
    const id = setInterval(() => {
      to = to ? 0 : 1;
      (look.fluid
        ? Animated.spring(x, { toValue: to, speed: 10, bounciness: 14, useNativeDriver: true })
        : Animated.timing(x, { toValue: to, duration: 300, easing: m3 ? Easing.bezier(0.2, 0, 0, 1) : Easing.linear, useNativeDriver: true })
      ).start();
    }, 1400);
    return () => {
      clearInterval(id);
      x.stopAnimation();
    };
  }, [look, m3, x]);
  return (
    <View style={{ width: 120, height: 40, borderRadius: 20, padding: 4, backgroundColor: C.gray }}>
      <Animated.View style={{ width: 56, height: 32, borderRadius: 16, backgroundColor: C.btnHi, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 56] }) }] }} />
    </View>
  );
}

function ButtonSample() {
  return (
    <Btn style={[sharedStyles.primaryBtn, { marginTop: 0, paddingHorizontal: 32 }]} onPress={noop}>
      <Text style={sharedStyles.primaryBtnText}>{T2('Gomb', 'Button')}</Text>
    </Btn>
  );
}

const SAMPLES = {
  colors: Card,
  text: Card,
  motion: MotionSample,
  btn: ButtonSample,
  chip: () => <Chips options={REPO_FILTERS.slice(0, 3)} value="all" onChange={noop} compact center />,
  seg: Selector,
  switch: () => (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <FluidSwitch value={false} onValueChange={noop} />
      <FluidSwitch value onValueChange={noop} />
    </View>
  ),
  search: () => (
    <View style={{ alignSelf: 'stretch' }}>
      <Search />
    </View>
  ),
  head: HeaderSample,
  nav: NavSample,
  card: Card,
  sheet: SheetSample,
  dialog: DialogSample,
};

// Ezek a valóságban képernyőszélesek: teljes méretben rajzoljuk, majd arányosan kicsinyítjük.
const WIDE = { colors: 260, text: 260, card: 260, seg: 260, search: 240, chip: 240, head: 0, nav: 0, sheet: 280, dialog: 300 };

export function Sample({ part }) {
  const { width: screen } = useWindowDimensions();
  const [box, setBox] = useState(0);
  const Body = SAMPLES[part];
  const real = part in WIDE ? WIDE[part] || screen : 0;
  // A minta egészben fér be a kockába: szélességre és magasságra is kicsinyítjük.
  const [contentH, setContentH] = useState(0);
  const height = TALL[part] || HEIGHT;
  const scale = Math.min(1, real && box ? box / real : 1, contentH ? (height - 8) / contentH : 1);
  return (
    <View pointerEvents="none" onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={{ height, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
      {box > 0 && (
        <View style={{ width: real || box, flexShrink: 0, transform: [{ scale }] }}>
          <View onLayout={(e) => setContentH(e.nativeEvent.layout.height)} style={{ alignItems: real ? 'stretch' : 'center' }}>
            <Body />
          </View>
        </View>
      )}
    </View>
  );
}
