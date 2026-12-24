import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Alert, AppState, Platform, View } from 'react-native';
import { AppRoot } from './src/AppRoot';
import { MaterialYouLib, PaperLib, SafeAreaLib } from './src/lib/optional';
import { loadLinksPref, loadLookPref, saveLinksPref, saveLookPref } from './src/storage/prefs';
import { InsetBridge } from './src/theme/insets';
import { buildPaperTheme } from './src/theme/paperTheme';
import { applyFluidFlag, DepthContext, FluidContext } from './src/theme/motion';
import { applyDynamicM3, customFromLegacy, getThemeById, setCustomKit } from './src/theme/themes';
import { DEPTH_PARTS, depthKey, LookContext, setActiveTheme, ThemeContext } from './src/theme/theme';
import { applyLinksInApp, LinksPrefContext } from './src/utils/links';
import { openLinkSettings, readSystemLinks } from './src/utils/systemLinks';

// DIAGNOSZTIKA (ideiglenes): release buildben a végzetes JS hiba helyett felugró ablakban mutatja a hibát és a hívási láncot,
// így kiderül, mi omlasztja össze az appot. A hiba kiderítése után ez a blokk törölhető.
if (global.ErrorUtils && global.ErrorUtils.setGlobalHandler) {
  global.ErrorUtils.setGlobalHandler((e, isFatal) => {
    try {
      const msg = String((e && e.message) || e);
      const stack = String((e && e.stack) || '').split('\n').slice(0, 12).join('\n');
      Alert.alert(isFatal ? 'Végzetes hiba' : 'Hiba', `${msg}\n\n${stack}`.slice(0, 1800));
    } catch (err) {
      // nincs mit tenni
    }
  });
}

// Material You: Androidon a telefon háttérképének témaszíne (a Google appokhoz hasonlóan).
// Ha a csomag nincs telepítve (vagy nem Android), marad az alap M3 lila. A hook megléte modulszinten dől el, így a hívás stabil.
const useDynamicScheme =
  Platform.OS === 'android' && MaterialYouLib && MaterialYouLib.useMaterial3Theme
    ? () => {
        // Ha a natív modul nincs a buildben (Expo Go, vagy nem épült újra az app), a hívás hibát dob: ilyenkor marad az alap M3 lila.
        try {
          const r = MaterialYouLib.useMaterial3Theme({ fallbackSourceColor: '#6750A4' });
          return (r && r.theme && r.theme.dark) || null;
        } catch (e) {
          return null;
        }
      }
    : () => null;

export default function App() {
  applyDynamicM3(useDynamicScheme());
  // Aktív kit + a saját kit (Megjelenés lap)
  const [themeId, setThemeId] = useState('original');
  const [custom, setCustom] = useState(null); // { base, look }
  const [lookReady, setLookReady] = useState(false);
  const themeRef = React.useRef('original');
  themeRef.current = themeId;
  const customRef = React.useRef(null);
  customRef.current = custom;
  setCustomKit(custom);
  const theme = getThemeById(themeId);
  const look = theme.look;
  setActiveTheme(theme.id);
  applyFluidFlag(look.fluid);
  useEffect(() => {
    let alive = true;
    loadLookPref().then((v) => {
      if (!alive) return;
      let c = v.custom;
      let id = v.theme;
      if (!c) {
        const mig = customFromLegacy(v.theme, v.overrides && v.overrides[v.theme]);
        if (mig) {
          c = mig;
          id = 'custom';
        }
      }
      setCustomKit(c);
      const t = getThemeById(id);
      setActiveTheme(t.id);
      setCustom(c);
      setThemeId(t.id);
      setLookReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  // Kit választása: a design elemek élőben váltanak, újratöltés csak eltérő színpalettánál kell.
  const select = useCallback((id) => {
    const t = getThemeById(id);
    setActiveTheme(t.id);
    setThemeId(t.id);
    saveLookPref({ theme: t.id, custom: customRef.current });
  }, []);
  // Saját kit mentése: a kiindulópont az aktív kit, az eredmény azonnal aktív lesz.
  // parts: elemenként a forrás-kit ({ btn: 'material3', nav: 'original', ... }), a szerkesztőből jön.
  const saveCustom = useCallback((nextLook, name, parts) => {
    const cur = getThemeById(themeRef.current);
    const next = {
      base: cur.custom ? cur.base : cur.id,
      look: { ...nextLook },
      name: name || '',
      parts: parts ? { ...parts } : cur.custom && cur.parts ? { ...cur.parts } : undefined,
    };
    setCustomKit(next);
    setActiveTheme('custom');
    setCustom(next);
    setThemeId('custom');
    saveLookPref({ theme: 'custom', custom: next });
  }, []);
  // Saját kit törlése: teljesen eltűnik (a mentésből is). Ha aktív volt, az alapjául szolgáló kitre váltunk.
  const deleteCustom = useCallback(() => {
    const base = customRef.current ? customRef.current.base : 'original';
    const wasActive = themeRef.current === 'custom';
    setCustomKit(null);
    const t = getThemeById(wasActive ? base : themeRef.current);
    setActiveTheme(t.id);
    setCustom(null);
    setThemeId(t.id);
    saveLookPref({ theme: t.id, custom: null });
  }, []);
  const themeValue = useMemo(() => ({ id: theme.id, theme, custom, select, saveCustom, deleteCustom }), [theme, custom, select, saveCustom, deleteCustom]);
  const anyDepth = DEPTH_PARTS.some((p) => look[depthKey(p)]);
  const depthValue = useMemo(() => ({ on: anyDepth, set: () => {} }), [anyDepth]);
  const fluidValue = useMemo(() => ({ on: look.fluid, set: () => {} }), [look.fluid]);

  // Material 3 kit: a Paper komponensek a kit palettájából kapják a témájukat
  const paperTheme = useMemo(() => (theme.m3 && PaperLib ? buildPaperTheme(theme.colors, theme.scheme) : null), [theme, theme.colorsId]);
  const withPaper = (node) => (paperTheme ? <PaperLib.PaperProvider theme={paperTheme}>{node}</PaperLib.PaperProvider> : node);
  const Provider = SafeAreaLib && SafeAreaLib.SafeAreaProvider ? SafeAreaLib.SafeAreaProvider : React.Fragment;
  const [linksOn, setLinksOn] = useState(true);
  applyLinksInApp(linksOn);
  // A kapcsoló a rendszerbeállítást tükrözi (Megnyitás alapértelmezetten → github.com). Ha az nem olvasható, a mentett érték marad.
  const syncSystemLinks = useCallback(() => {
    return readSystemLinks().then((s) => {
      if (s === 'on' || s === 'off') setLinksOn(s === 'on');
    });
  }, []);
  useEffect(() => {
    let alive = true;
    // A mentett érték és a rendszerbeállítás egyszerre olvasódik (nem egymás után), és a kapcsoló egyszer áll be (nincs villanás).
    Promise.all([loadLinksPref(), readSystemLinks()]).then(([pref, sys]) => {
      if (!alive) return;
      setLinksOn(sys === 'on' || sys === 'off' ? sys === 'on' : pref);
    });
    // A rendszerbeállításból visszatérve újra kiolvassuk, mit választott a felhasználó.
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') syncSystemLinks();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [syncSystemLinks]);
  // Az alkalmazás nem állíthatja át magától az alapértelmezett kezelőt (Android csak a felhasználónak engedi),
  // ezért a kapcsoló megnyitja a megfelelő rendszer-oldalt; az állapotot visszatéréskor olvassuk újra.
  const setLinks = useCallback((v) => {
    setLinksOn(v);
    saveLinksPref(v);
    if (Platform.OS === 'android') openLinkSettings();
  }, []);
  const linksValue = useMemo(() => ({ on: linksOn, set: setLinks }), [linksOn, setLinks]);
  if (!lookReady) return <View style={{ flex: 1, backgroundColor: '#000000' }} />;
  return (
    <Provider>
      <ThemeContext.Provider value={themeValue}>
        <LookContext.Provider value={look}>
          <DepthContext.Provider value={depthValue}>
            <FluidContext.Provider value={fluidValue}>
              <LinksPrefContext.Provider value={linksValue}>
                <InsetBridge>
                  <React.Fragment key={theme.colorsId || theme.id}>
                    {withPaper(<AppRoot />)}
                  </React.Fragment>
                </InsetBridge>
              </LinksPrefContext.Provider>
            </FluidContext.Provider>
          </DepthContext.Provider>
        </LookContext.Provider>
      </ThemeContext.Provider>
    </Provider>
  );
}