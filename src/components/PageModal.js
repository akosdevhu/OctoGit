import React, { useRef, useLayoutEffect, useEffect, useContext } from 'react';
import { Animated, Dimensions, Easing } from 'react-native';
import { AppModal as Modal } from './glass/GlassLayer';
import { C } from '../theme/colors';

// Az oldalról beúszás közös mozgása: jobbról jön be, visszalépéskor jobbra megy ki.
function useSlide(onClose, visible) {
  const W = Dimensions.get('window').width;
  const x = useRef(new Animated.Value(W)).current;
  const closing = useRef(false);
  const alive = useRef(true);
  const cb = useRef(onClose);
  cb.current = onClose;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!visible) return;
    closing.current = false;
    x.setValue(W);
    Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useRef((...args) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(x, { toValue: W, duration: 210, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
      cb.current && cb.current(...args);
      // Ha a bezárást a hívó elutasította, az oldal visszajön, nem marad a képernyőn kívül.
      setTimeout(() => {
        closing.current = false;
        if (alive.current) x.setValue(0);
      }, 450);
    });
  }).current;

  return { x, close };
}

// Teljes oldalas „új oldal” (nem alulról nyíló lap).
// onBack: ha a vissza gomb nem az egész oldalt zárja be (pl. belső aloldal), megkapja a bezáró függvényt.
export function PageModal({ visible = true, onClose, onBack, children }) {
  const { x, close } = useSlide(onClose, visible);
  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onBack ? () => onBack(close) : close}>
      <Animated.View style={{ flex: 1, transform: [{ translateX: x }] }}>{children(close)}</Animated.View>
    </Modal>
  );
}

// A repó nézet ezt kapcsolja be (a benne nyíló elemek tudják, hogy egy oldalon belül vannak).
export const RepoPagesContext = React.createContext(false);
export const useInRepo = () => useContext(RepoPagesContext);

const SlideContext = React.createContext(null);

// Saját Modalt rajzoló képernyőkhöz: a képernyő az animált onClose-t kapja, a Modalja helyett pedig SlideModal áll.
// Mindenhonnan oldalként (jobbról) nyílik, nem alulról felcsúszó lapként.
export function withSlide(Screen, isOpen = (p) => p.visible !== false) {
  return function Sliding(props) {
    const { x, close } = useSlide(props.onClose, isOpen(props));
    return (
      <SlideContext.Provider value={x}>
        <Screen {...props} onClose={close} />
      </SlideContext.Provider>
    );
  };
}

export function SlideModal({ children, ...props }) {
  const x = useContext(SlideContext);
  if (!x) return <Modal {...props}>{children}</Modal>;
  return (
    <Modal {...props} transparent presentationStyle={undefined} animationType="none">
      <Animated.View style={{ flex: 1, backgroundColor: C.bg, transform: [{ translateX: x }] }}>{children}</Animated.View>
    </Modal>
  );
}
