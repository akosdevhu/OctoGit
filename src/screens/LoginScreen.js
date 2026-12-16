import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, StatusBar, Platform, Animated, ActivityIndicator, KeyboardAvoidingView, Image, Keyboard, Dimensions, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInWithBrowser } from '../../auth';
import { OCTO_SPRITE, OCTO_SPRITE_RATIO } from '../assets';
import { Btn } from '../components/ui/Btn';
import { tr, useLang } from '../i18n/index';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

const LOGIN_PAD_BOTTOM = 40;

export function LoginScreen({ onLoggedIn }) {
  useLang();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [kbOpen, setKbOpen] = useState(false);
  const fade = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const bottomRef = useRef(null);
  const barBottom = useRef(null);
  const kbOpenRef = useRef(false);
  const baseH = useRef(Dimensions.get('window').height);
  const kbHRef = useRef(Math.round(Dimensions.get('window').height * 0.4));
  const logoLift = useRef(new Animated.Value(0)).current;
  const lay = useRef({ bottomY: 0, centerY: 0, logoY: 0, logoH: 0 });
  const moveTo = useCallback(
    (v, logoV = 0) => {
      const cfg = { duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: true };
      Animated.parallel([
        Animated.timing(lift, { toValue: v, ...cfg }),
        Animated.timing(logoLift, { toValue: logoV, ...cfg }),
      ]).start();
    },
    [lift, logoLift]
  );
  const liftFor = (kbH, screenY) => {
    if (barBottom.current == null) return 0;
    const winH = Dimensions.get('window').height;
    const kbTop = Math.min(screenY == null ? Infinity : screenY, winH - kbH);
    const overlap = barBottom.current - kbTop;
    return overlap > 0 ? -(overlap + 2) : 0;
  };
  const logoFor = (liftVal) => {
    const L = lay.current;
    const logoTop = L.centerY + L.logoY;
    const logoBottom = logoTop + L.logoH;
    const blockTop = L.bottomY + liftVal;
    const overlap = logoBottom + 14 - blockTop;
    if (overlap <= 0) return 0;
    const maxUp = Math.max(0, logoTop - 70);
    return -Math.min(overlap, maxUp);
  };
  const goTo = (kbH, screenY) => {
    const l = liftFor(kbH, screenY);
    moveTo(l, logoFor(l));
  };
  const onWrapLayout = (e) => {
    if (kbOpenRef.current) return;
    const { y, height } = e.nativeEvent.layout;
    barBottom.current = y + height - LOGIN_PAD_BOTTOM;
  };
  const onInputFocus = () => {
    kbOpenRef.current = true;
    setKbOpen(true);
    if (Platform.OS !== 'ios') goTo(kbHRef.current);
  };
  const onInputBlur = () => {
    kbOpenRef.current = false;
    setKbOpen(false);
    if (Platform.OS !== 'ios') moveTo(0);
  };
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => {
      kbOpenRef.current = true;
      setKbOpen(true);
      if (ios) return;
      const kbH = e.endCoordinates.height;
      kbHRef.current = kbH;
      const winH = Dimensions.get('window').height;
      if (baseH.current - winH > kbH * 0.5) moveTo(0);
      else goTo(kbH, e.endCoordinates.screenY);
    });
    const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => {
      kbOpenRef.current = false;
      setKbOpen(false);
      moveTo(0);
    });
    return () => {
      a.remove();
      b.remove();
    };
  }, [moveTo]);
  useEffect(() => {
    Animated.timing(fade, { toValue: kbOpen ? 0 : 1, duration: 200, useNativeDriver: true }).start();
  }, [kbOpen, fade]);

  const login = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await signInWithBrowser();
      if (res.ok) {
        onLoggedIn(res.token);
        return;
      }
      if (res.reason !== 'cancel' && res.reason !== 'dismiss') {
        setError('Nem sikerült a bejelentkezés. Próbáld újra.');
      }
    } catch (e) {
      setError('Nem sikerült a bejelentkezés. Ellenőrizd az internetkapcsolatot.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      onLayout={onWrapLayout}
      style={styles.loginWrap}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle={C.statusBar} backgroundColor={C.bg} />
      <View
        style={styles.loginCenter}
        pointerEvents="none"
        onLayout={(e) => {
          lay.current.centerY = e.nativeEvent.layout.y;
        }}
      >
        <Animated.View
          style={[styles.loginLogo, { transform: [{ translateY: logoLift }] }]}
          onLayout={(e) => {
            lay.current.logoY = e.nativeEvent.layout.y;
            lay.current.logoH = e.nativeEvent.layout.height;
          }}
        >
          <Image source={OCTO_SPRITE} style={styles.loginLogoImg} resizeMode="contain" />
        </Animated.View>
        <Animated.View style={{ opacity: fade, alignItems: 'center' }}>
          <Text style={styles.loginTitle}>{tr('Üdv!')}</Text>
          <Text style={styles.loginSub}>{tr('Lépj be a GitHub-fiókoddal.')}</Text>
        </Animated.View>
      </View>

      <Animated.View
        ref={bottomRef}
        collapsable={false}
        onLayout={(e) => {
          lay.current.bottomY = e.nativeEvent.layout.y;
        }}
        style={[styles.loginBottom, { transform: [{ translateY: lift }] }]}
      >
        <View style={{ gap: 12 }}>
          {!!error && <Text style={styles.loginError}>{tr(error)}</Text>}
          <Btn
            style={[styles.loginBtn, busy && { opacity: 0.6 }]}
            activeOpacity={0.85}
            onPress={login}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color={C.text} />
            ) : (
              <>
                <Ionicons name="logo-github" size={20} color={C.text} />
                <Text style={styles.loginBtnText}>{tr('Bejelentkezés GitHubbal')}</Text>
              </>
            )}
          </Btn>
        </View>

        {__DEV__ && (
          <Btn
            style={styles.devLink}
            activeOpacity={0.7}
            onPress={() => onLoggedIn(null)}
          >
            <Text style={styles.devLinkText}>{tr('Belépés fejlesztőként')}</Text>
          </Btn>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  loginWrap: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24, paddingBottom: LOGIN_PAD_BOTTOM },
  loginCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loginLogo: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: C.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginLogoImg: { width: 66, height: Math.round(66 * OCTO_SPRITE_RATIO) },
  loginTitle: { color: C.text, fontSize: 28, fontWeight: '800', marginTop: 24 },
  loginSub: {
    color: C.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 10,
    paddingHorizontal: 12,
  },
  loginBottom: { gap: 12 },
  loginError: { color: C.red, fontSize: 13, textAlign: 'center' },
  loginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 60,
    borderRadius: 25,
    backgroundColor: '#2ea043',
  },
  loginBtnText: { color: C.text, fontSize: 16, fontWeight: '700' },
  devLink: { alignItems: 'center', paddingVertical: 10 },
  devLinkText: { color: C.muted, fontSize: 14, fontWeight: '600' },
}));
