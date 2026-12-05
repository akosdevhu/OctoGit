import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, StatusBar, Platform, Pressable, AppState } from 'react-native';
import { getStoredToken, signOut } from '../auth';
import { AppAlertHost } from './components/AppAlert';
import { BootLoader } from './components/BootLoader';
import { applyCurLang, CUR_LANG, deviceLang, LangContext } from './i18n/index';
import { MainApp } from './navigation/MainApp';
import { LoginScreen } from './screens/LoginScreen';
import { loadLangPref, saveLangPref } from './storage/prefs';
import { sharedStyles } from './styles/shared';
import { C } from './theme/colors';
import { BottomExtraContext } from './theme/insets';

export function AppRoot() {
  React.useContext(BottomExtraContext);
  const [status, setStatus] = useState('loading');
  const [token, setToken] = useState(null);
  const [retryKey, setRetryKey] = useState(0);
  const [sysLang, setSysLang] = useState(deviceLang);
  const [langPref, setLangPref] = useState('system');
  const lang = langPref === 'system' ? sysLang : langPref;
  applyCurLang(lang);
  const changeLangPref = useCallback((v) => {
    setLangPref(v);
    saveLangPref(v);
  }, []);
  const langValue = useMemo(() => ({ lang, pref: langPref, setPref: changeLangPref }), [lang, langPref, changeLangPref]);

  useEffect(() => {
    let alive = true;
    loadLangPref().then((v) => alive && setLangPref(v));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setSysLang(deviceLang());
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let alive = true;
    getStoredToken()
      .then((t) => {
        if (!alive) return;
        setToken(t || null);
        setStatus(t ? 'in' : 'out');
      })
      .catch(() => {
        if (alive) setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [retryKey]);

  const handleLogout = useCallback(async () => {
    await signOut();
    setToken(null);
    setStatus('out');
  }, []);

  let screen;
  if (status === 'loading') {
    screen = (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <BootLoader label={CUR_LANG === 'hu' ? 'Bejelentkezés keresése…' : 'Looking for your sign-in…'} />
      </View>
    );
  } else if (status === 'error') {
    screen = (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
        <Text style={{ color: C.soft, fontSize: 15, textAlign: 'center', marginBottom: 16 }}>
          {CUR_LANG === 'hu'
            ? 'Nem sikerült elérni a mentett bejelentkezést. Oldd fel a telefont, majd próbáld újra.'
            : 'Could not access the saved sign-in. Unlock your phone and try again.'}
        </Text>
        <Pressable
          style={sharedStyles.primaryBtn}
          onPress={() => {
            setStatus('loading');
            setRetryKey((k) => k + 1);
          }}
        >
          <Text style={sharedStyles.primaryBtnText}>{CUR_LANG === 'hu' ? 'Újra' : 'Retry'}</Text>
        </Pressable>
      </View>
    );
  } else if (status === 'out') {
    screen = (
      <LoginScreen
        onLoggedIn={(t) => {
          setToken(t || null);
          setStatus('in');
        }}
      />
    );
  } else {
    screen = <MainApp token={token} onLogout={handleLogout} />;
  }
  return (
    <LangContext.Provider value={langValue}>
      {screen}
      <AppAlertHost />
    </LangContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
});
