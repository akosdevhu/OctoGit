import { LiquidShine, LiquidPanel, PANEL_GLASS } from '../glass/LiquidShine';
import { GlassPortal, useGlassStage } from '../glass/GlassLayer';
import React from 'react';
import { Animated, Easing, Keyboard, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useGlassOff, AMOLED } from '../../storage/glassOff';
import { GlassSheen } from '../glass/GlassSheen';
import { sharedStyles } from '../../styles/shared';
import { useDepth, partKit, SH } from '../../theme/theme';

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
export function SheetSurface({ style, children, inline, ...rest }) {
  const depthOn = useDepth('sheet');
  const full = React.useContext(KeyboardContext) > 0;
  // A lap színe: felfelé húzáskor (gumiszerű elhúzás) a lap alatt ezzel a színnel folytatódik a felület, így nem látszik ki a háttér.
  const liquid = partKit('sheet') === 'liquidglass';
  // Android 13+ és Liquid Glass lap: ugyanaz az üveg, mint az alsó sáv kapszulája.
  // inline: beágyazott minta, ott nincs élő üveg.
  const glass = liquid && PANEL_GLASS && !inline;
  const off = useGlassOff();
  const bg = liquid ? (off ? AMOLED : 'rgba(24,24,24,0.93)') : StyleSheet.flatten(sharedStyles.sheet).backgroundColor;
  return (
    <Animated.View
      style={[
        sharedStyles.sheet,
        depthOn && SHEET_DEPTH,
        full && { flex: 1, paddingBottom: 14 },
        style,
        liquid && { backgroundColor: bg, elevation: 0, shadowOpacity: 0 },
        glass && GLASS_SHEET,
      ]}
      {...rest}
    >
      {glass ? (
        <LiquidPanel r={SH.sheet} bleed={300} />
      ) : (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -300, height: 300, backgroundColor: bg }} />
      )}
      {!glass && depthOn && <GlassSheen r={24} k={0.7} part="sheet" flatBottom inset={{ t: 1, l: 0, r: 0, b: 0 }} />}
      {!glass && liquid && <LiquidShine r={24} />}
      {children}
    </Animated.View>
  );
}

const GLASS_SHEET = { backgroundColor: 'transparent', borderWidth: 0, borderTopWidth: 0 };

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
  // Ha a rendszer már összenyomta az ablakot a billentyűzet miatt, annyival kevesebbet emelünk.
  const [shrink, setShrink] = React.useState(0);
  const baseH = React.useRef(0);
  const kbRef = React.useRef(0);
  kbRef.current = kb;
  const onLayout = (e) => {
    const h = e.nativeEvent.layout.height;
    if (!kbRef.current) baseH.current = h;
    setShrink(kbRef.current ? Math.max(0, baseH.current - h) : 0);
  };
  const dur = React.useRef(180);
  React.useEffect(() => {
    Animated.timing(lift, { toValue: Math.max(0, kb - shrink), duration: dur.current, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [kb, shrink, lift]);
  React.useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      dur.current = e.duration || 180;
      setKb(e.endCoordinates ? e.endCoordinates.height : 0);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => {
      dur.current = (e && e.duration) || 150;
      setKb(0);
      setShrink(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [lift]);
  return (
    <KeyboardContext.Provider value={kb}>
      <Animated.View onLayout={onLayout} style={[{ flex: 1, paddingBottom: lift }, style]}>{children}</Animated.View>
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
  const stage = useGlassStage();
  const content = (
    <View style={{ flex: 1 }} onStartShouldSetResponder={() => true} onLayout={enter}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM, opacity: dim }]} />
      <Animated.View style={{ flex: 1, transform: [{ translateY: enterY }] }}>{children}</Animated.View>
    </View>
  );
  // Liquid Glass lapnál nem külön ablak, hanem a saját ablak felső rétege, hogy az üveg lássa a hátteret.
  if (stage && partKit('sheet') === 'liquidglass') {
    return mounted ? <GlassPortal onBack={onClose}>{content}</GlassPortal> : null;
  }
  return (
    <Modal visible={mounted} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      {content}
    </Modal>
  );
}