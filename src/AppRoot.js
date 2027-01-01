import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, StatusBar, Platform, Pressable, AppState } from 'react-native';
import { ensureFreshToken, onTokenRefreshed, signOut, setLogoutReason, popLogoutReason } from '../auth';
import { appAlert, AppAlertHost } from './components/AppAlert';
import { GlassStage } from './components/glass/GlassLayer';
import { BootLoader } from './components/BootLoader';
import { applyCurLang, CUR_LANG, deviceLang, LangContext } from './i18n/index';
import { MainApp } from './navigation/MainApp';
import { clearHttpCache } from './services/httpCache';
import { clearSnapshot } from './storage/snapshot';
import { clearAutoRepoIcons } from './storage/repoIcons';
import { LoginScreen } from './screens/LoginScreen';
import { loadLangPref, saveLangPref } from './storage/prefs';
import { sharedStyles } from './styles/shared';
import { C } from './theme/colors';
import { BottomExtraContext } from './theme/insets';
import { themedStyles } from './theme/theme';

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
      if (st === 'active') {
        setSysLang(deviceLang());
        // megnyitáskor/visszatéréskor lejárat előtt megújítjuk a tokent
        ensureFreshToken().catch(() => {});
      }
    });
    // ha az app sokáig nyitva marad, időnként ellenőrizzük a lejáratot
    const timer = setInterval(() => ensureFreshToken().catch(() => {}), 5 * 60 * 1000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, []);

  // Megújult a token: az új token kerül a MainApp-nak
  useEffect(() => onTokenRefreshed((t) => setToken(t)), []);

  useEffect(() => {
    let alive = true;
    ensureFreshToken()
      .then(async (t) => {
        // Debug: ha volt már belépés, de induláskor nincs token a tárban, jegyezzük fel
        if (!t) await setLogoutReason('induláskor nincs mentett token a tárban', true);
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

  // Debug: a login képernyőn megmutatja, miért léptették ki automatikusan
  useEffect(() => {
    if (status === 'out') {
      popLogoutReason().then((r) => r && appAlert('Kijelentkeztetés oka', r));
    }
  }, [status]);

  const handleLogout = useCallback(async () => {
    await signOut();
    // A másik fiók adata (gyorsítótár, mentett kezdőadat) nem szivároghat át.
    clearHttpCache();
    clearSnapshot();
    clearAutoRepoIcons();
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
      <GlassStage>{screen}</GlassStage>
      <AppAlertHost />
    </LangContext.Provider>
  );
}

const styles = themedStyles(() => ({
  container: {
    flex: 1,
    backgroundColor: C.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 44,
  },
}));