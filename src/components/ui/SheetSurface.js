import React from 'react';
import { Animated, Easing, Keyboard, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GlassSheen } from '../glass/GlassSheen';
import { sharedStyles } from '../../styles/shared';
import { useDepth } from '../../theme/theme';

// Mélységhatású árnyék a lapok (bottom sheet) fölött.
const SHEET_DEPTH = {
  shadowColor: '#000',
  shadowOpacity: 0.7,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: -6 },
  elevation: 18,
};

// A lapok mögötti sötétítés színe (a Material 3 "scrim" jellegű, lágyabb, mint a korábbi 70%-os fekete).
const SCRIM = 'rgba(0,0,0,0.5)';

// A billentyűzet magassága (0, ha nincs fent). A KeyboardLift adja.
const KeyboardContext = React.createContext(0);
const topGap = () => (StatusBar.currentHeight || 47) + 8;

// A felugró lapok közös felülete: bekapcsolt mélységhatásnál árnyékot és
// üvegfényt kap (a téma vagy a Megjelenés lap beállítása szerint).
// Billentyűzetnél a lap teljes magasságúra nő, hogy minden látszódjon.
export function SheetSurface({ style, children, ...rest }) {
  const depthOn = useDepth('sheet');
  const full = React.useContext(KeyboardContext) > 0;
  // A lap színe: felfelé húzáskor (gumiszerű elhúzás) a lap alatt ezzel a színnel folytatódik a felület, így nem látszik ki a háttér.
  const bg = StyleSheet.flatten(sharedStyles.sheet).backgroundColor;
  return (
    <Animated.View style={[sharedStyles.sheet, depthOn && SHEET_DEPTH, full && { flex: 1, paddingBottom: 14 }, style]} {...rest}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -300, height: 300, backgroundColor: bg }} />
      {depthOn && <GlassSheen r={24} k={0.7} part="sheet" flatBottom inset={{ t: 1, l: 0, r: 0, b: 0 }} />}
      {children}
    </Animated.View>
  );
}

// A lap fölötti, kattintható sötét rész: billentyűzetnél csak a státuszsáv alatti sáv marad.
export function SheetBackdrop({ onPress }) {
  const full = React.useContext(KeyboardContext) > 0;
  return <Pressable style={full ? { height: topGap() } : { flex: 1 }} onPress={onPress} />;
}

// A lap tartalma: ha elfér, nem görgethető és a lap pont akkora, amekkora a
// tartalma; csak akkor görget, ha a tartalom a képernyőnél is hosszabb lenne.
// Billentyűzetnél kitölti a teljes lapot. chrome = a lap többi részének magassága.
export function SheetScroll({ chrome = 190, style, children, ...rest }) {
  const { height: H } = useWindowDimensions();
  const kb = React.useContext(KeyboardContext);
  const [box, setBox] = React.useState(0);
  const [content, setContent] = React.useState(0);
  const maxH = Math.max(160, H - topGap() - 8 - chrome - kb);
  return (
    <ScrollView
      {...rest}
      style={[kb > 0 ? { flex: 1 } : { flexGrow: 0, maxHeight: maxH }, style]}
      scrollEnabled={content > box + 1}
      bounces={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      onLayout={(e) => setBox(e.nativeEvent.layout.height)}
      onContentSizeChange={(w, h) => setContent(h)}
    >
      {children}
    </ScrollView>
  );
}

// A billentyűzet felemeli a lapot (nem csúszik elé): a külső nézet alsó
// margóját animálja a billentyűzet magasságával, iOS-en és Androidon is.
export function KeyboardLift({ children, style }) {
  const lift = React.useRef(new Animated.Value(0)).current;
  const [kb, setKb] = React.useState(0);
  React.useEffect(() => {
    const ios = Platform.OS === 'ios';
    const go = (to, dur) => Animated.timing(lift, { toValue: to, duration: dur, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      const h = e.endCoordinates ? e.endCoordinates.height : 0;
      setKb(h);
      go(h, e.duration || 180);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      setKb(0);
      go(0, (e && e.duration) || 150);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [lift]);
  return (
    <KeyboardContext.Provider value={kb}>
      <Animated.View style={[{ flex: 1, paddingBottom: lift }, style]}>{children}</Animated.View>
    </KeyboardContext.Provider>
  );
}

// A felugró lapok közös ablaka. A beépített "slide" animáció helyett itt külön mozog a lap (alulról csúszik be) és
// külön tűnik elő a sötétítés (finoman áttűnik), így a háttér nem "csúszik fel" a lappal együtt.
// Az ablak minden érintést elnyel, tehát a mögötte lévő oldal nem kezelhető (frissítés, görgetés, koppintás).
export function SheetModal({ visible, onClose, drag, children }) {
  const { height: H } = useWindowDimensions();
  const p = React.useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = React.useState(!!visible);
  const entered = React.useRef(false);
  const visibleRef = React.useRef(!!visible);
  visibleRef.current = !!visible;
  // A bemenet csak akkor indul, amikor a lap tartalma már felépült és elrendeződött (onLayout), különben a felépítés
  // közben induló animáció akadozna. Material 3 "emphasized" görbék: lassuló belépés, gyorsuló kilépés.
  const enter = React.useCallback(() => {
    if (entered.current || !visibleRef.current) return;
    entered.current = true;
    requestAnimationFrame(() => {
      Animated.timing(p, { toValue: 1, duration: 320, easing: Easing.bezier(0.05, 0.7, 0.1, 1), useNativeDriver: true }).start();
    });
  }, [p]);
  React.useEffect(() => {
    if (visible) {
      entered.current = false;
      p.setValue(0);
      setMounted(true);
    } else {
      entered.current = false;
      Animated.timing(p, { toValue: 0, duration: 200, easing: Easing.bezier(0.3, 0, 0.8, 0.15), useNativeDriver: true }).start(({ finished }) => {
        if (finished && !visibleRef.current) setMounted(false);
      });
    }
  }, [visible, p]);
  // A két natív érték szorzata egyszer jön létre (nem minden rendernél), hogy ne épüljön újra a natív animációs gráf.
  const dim = React.useMemo(() => (drag && drag.dim ? Animated.multiply(p, drag.dim) : p), [p, drag && drag.dim]);
  const enterY = React.useMemo(() => p.interpolate({ inputRange: [0, 1], outputRange: [H, 0] }), [p, H]);
  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1 }} onStartShouldSetResponder={() => true} onLayout={enter}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM, opacity: dim }]} />
        <Animated.View style={{ flex: 1, transform: [{ translateY: enterY }] }}>{children}</Animated.View>
      </View>
    </Modal>
  );
}