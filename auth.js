// auth.js – GitHub bejelentkezés böngészőn keresztül (a felhasználónak nem kell tokent kezelnie)
//
// Telepítés:
//   npx expo install expo-auth-session expo-web-browser expo-secure-store expo-crypto
//
// app.json -> "expo": { "scheme": "octogit" }
//
// Két mód van, mindkettő ugyanazt adja: a böngészőben lép be a user, az app pedig
// a háttérben megkapja és biztonságosan eltárolja a tokent.
//   1) signInWithBrowser()    – legfolyékonyabb (kell hozzá egy pici backend, lásd worker.js)
//   2) signInWithDeviceFlow() – nem kell backend, de a user begépel egy kódot a böngészőben

import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as SecureStore from 'expo-secure-store';

WebBrowser.maybeCompleteAuthSession();

// ---------- Beállítások ----------
// GitHub -> Settings -> Developer settings -> OAuth Apps -> New OAuth App
// A client ID nem titok, nyugodtan lehet az appban.
const CLIENT_ID = 'Ov23ctnytQVkyv5t1D62';
const SCOPES = ['repo', 'read:user', 'read:org', 'notifications'];

// A backend címe (worker.js), csak az 1) módhoz kell
const EXCHANGE_URL = 'https://octogit-login.octoleader.workers.dev/exchange';
// A megújítás ugyanazon a workeren van (/refresh)
const REFRESH_URL = EXCHANGE_URL.replace(/\/exchange$/, '/refresh');

// Az app sémája: egyeznie kell az app.json "scheme" értékével
// és a GitHub OAuth App "Authorization callback URL"-jével: octogit://auth
const REDIRECT_URI = AuthSession.makeRedirectUri({ scheme: 'octogit', path: 'auth' });

const TOKEN_KEY = 'github_access_token';

// ---------- Token tárolás (titkosított, a telefon kulcstartójában) ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Memóriagyorsítótár: a SecureStore olvasása natív Keystore-hívás (lassú, főleg hideg indításkor), az ensureFreshToken
// viszont minden előtérbe lépéskor és 5 percenként fut. Ezért a token és a lejárata egyszer olvasódik be, utána memóriából jön.
// undefined = még nem olvastuk, null / 0 = tudjuk, hogy nincs. Csak ez a modul ír a tárba, így nem tud elavulni.
// A refresh tokent szándékosan NEM tartjuk memóriában: egyszer használatos, a megújításkor mindig a tárból olvassuk.
const mem = { token: undefined, exp: undefined };

// Elérhetőség: az első feloldás után a háttérből is olvasható (nem csak feloldott telefonnál).
const STORE_OPTS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

// Visszaad: a token (string), vagy null, ha TÉNYLEG nincs mentett token.
// Ha a tár olvasása hibázik (pl. zárolt telefon, Keystore-hiba), újrapróbálja,
// és ha továbbra sem megy, hibát dob – ilyenkor az app NEM léptet ki.
export async function getStoredToken() {
  let lastErr = null;
  for (let i = 0; i < 4; i++) {
    try {
      const t = await SecureStore.getItemAsync(TOKEN_KEY, STORE_OPTS);
      if (t) {
        mem.token = t;
        return t;
      }
      // régi (alapértelmezett hozzáférésű) bejegyzés? próbáljuk meg opciók nélkül
      const legacy = await SecureStore.getItemAsync(TOKEN_KEY);
      if (legacy) {
        // átmentés az új hozzáférési szintre, hibát nem dobunk
        SecureStore.setItemAsync(TOKEN_KEY, legacy, STORE_OPTS).catch(() => {});
        mem.token = legacy;
        return legacy;
      }
      return null;
    } catch (e) {
      lastErr = e;
      await sleep(400 * (i + 1));
    }
  }
  throw lastErr || new Error('secure_store_unavailable');
}

const REASON_KEY = 'last_logout_reason';
const LOGIN_KEY = 'last_login_info';
const REFRESH_KEY = 'github_refresh_token';
const EXPIRES_KEY = 'github_token_expires_at';

// Elmenti az access tokent, és ha a GitHub lejáró tokent adott, a refresh tokent és a lejárat idejét is.
async function saveTokens(data) {
  await SecureStore.setItemAsync(TOKEN_KEY, data.access_token, STORE_OPTS);
  mem.token = data.access_token;
  try {
    if (data.refresh_token) {
      const exp = data.expires_in ? Date.now() + Number(data.expires_in) * 1000 : 0;
      // A refresh token és a lejárat egymástól független írások: egyszerre mennek.
      await Promise.all([
        SecureStore.setItemAsync(REFRESH_KEY, data.refresh_token, STORE_OPTS),
        exp ? SecureStore.setItemAsync(EXPIRES_KEY, String(exp)) : SecureStore.deleteItemAsync(EXPIRES_KEY),
      ]);
      mem.exp = exp;
    } else {
      await Promise.all([SecureStore.deleteItemAsync(REFRESH_KEY), SecureStore.deleteItemAsync(EXPIRES_KEY)]);
      mem.exp = 0;
    }
  } catch (e) {
    mem.exp = undefined; // bizonytalan állapot: legközelebb a tárból olvassuk
  }
}

// Belépés után: tokenek mentése + debug adat (mikor, melyik token, kaptunk-e refresh tokent)
async function saveLogin(data) {
  await saveTokens(data);
  // Csak debug adat: nem várjuk meg, a belépés ettől nem lassul.
  try {
    SecureStore.setItemAsync(
      LOGIN_KEY,
      `${new Date().toISOString()} ...${data.access_token.slice(-4)} (lejárat: ${
        data.expires_in ? data.expires_in + ' mp' : 'nincs'
      }, refresh token: ${data.refresh_token ? 'van' : 'nincs'})`
    ).catch(() => {});
  } catch (e) {}
}

export async function signOut() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  mem.token = null;
  mem.exp = 0;
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(EXPIRES_KEY),
      SecureStore.deleteItemAsync(LOGIN_KEY),
    ]);
  } catch (e) {}
}

// ---------- Token megújítás (lejáró tokenek: 8 óra, a refresh token 6 hónap) ----------

const refreshListeners = new Set();
// Ha a token megújult, értesíti az appot (fn(újToken)); visszaad egy leiratkozó függvényt.
export function onTokenRefreshed(fn) {
  refreshListeners.add(fn);
  return () => {
    refreshListeners.delete(fn);
  };
}

export async function hasRefreshToken() {
  try {
    return !!(await SecureStore.getItemAsync(REFRESH_KEY));
  } catch (e) {
    return false;
  }
}

let refreshing = null;
// Egyszerre csak egy megújítás futhat (a refresh token egyszer használatos).
// Visszaad: { ok: true, token } vagy { ok: false, retry, reason }
//   retry = true: átmeneti hiba (hálózat, szerverhiba) – NEM kell kijelentkeztetni.
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function doRefresh() {
  let rt;
  try {
    rt = await SecureStore.getItemAsync(REFRESH_KEY);
  } catch (e) {
    return { ok: false, retry: true, reason: 'store_unavailable' };
  }
  if (!rt) return { ok: false, retry: false, reason: 'no_refresh_token' };

  let res;
  try {
    res = await fetch(REFRESH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });
  } catch (e) {
    return { ok: false, retry: true, reason: 'network' };
  }

  let data = null;
  try {
    data = await res.json();
  } catch (e) {}

  if (data && data.access_token) {
    try {
      await saveTokens(data);
    } catch (e) {}
    refreshListeners.forEach((fn) => {
      try {
        fn(data.access_token);
      } catch (e) {}
    });
    return { ok: true, token: data.access_token };
  }
  if (res.status >= 500) return { ok: false, retry: true, reason: `http_${res.status}` };
  if (!data) return { ok: false, retry: false, reason: `http_${res.status}` };
  return { ok: false, retry: false, reason: data.error || 'refresh_failed' };
}

// A mentett token; ha lejárt vagy 10 percen belül lejár, előbb megújítja.
// Ugyanúgy hibát dob, mint a getStoredToken, ha a tár nem olvasható.
export async function ensureFreshToken() {
  // Meleg úton (token és lejárat már a memóriában) nincs Keystore-hívás.
  const token = mem.token || (await getStoredToken());
  if (!token) return null;
  let exp = mem.exp;
  if (exp === undefined) {
    exp = 0;
    try {
      exp = Number((await SecureStore.getItemAsync(EXPIRES_KEY)) || 0);
      mem.exp = exp;
    } catch (e) {}
  }
  if (exp && Date.now() > exp - 10 * 60 * 1000) {
    const r = await refreshAccessToken();
    if (r.ok) return r.token;
    // sikertelen megújítás: a régi tokent adjuk vissza, a 401-et a tokenReallyInvalid kezeli
  }
  return token;
}

// Debug: az automatikus kijelentkeztetés okának elmentése.
// requireLogin = true: csak akkor ment, ha volt már belépés (ne jelezzen első indításkor).
export async function setLogoutReason(reason, requireLogin) {
  try {
    const login = await SecureStore.getItemAsync(LOGIN_KEY);
    if (requireLogin && !login) return;
    await SecureStore.setItemAsync(
      REASON_KEY,
      `${new Date().toISOString()} | ${reason} | belépés: ${login || 'ismeretlen (régi token)'}`
    );
  } catch (e) {}
}

// Kiolvassa és törli a legutóbbi kijelentkeztetés okát (null, ha nincs).
export async function popLogoutReason() {
  try {
    const v = await SecureStore.getItemAsync(REASON_KEY);
    if (v) await SecureStore.deleteItemAsync(REASON_KEY);
    return v;
  } catch (e) {
    return null;
  }
}

// ---------- 1) Böngészős belépés (kód + PKCE, a secretet a backend tartja) ----------

export async function signInWithBrowser() {
  const request = new AuthSession.AuthRequest({
    clientId: CLIENT_ID,
    scopes: SCOPES,
    redirectUri: REDIRECT_URI,
    usePKCE: true,
  });

  // Megnyitja a böngészőt (iOS: ASWebAuthenticationSession, Android: Custom Tab).
  // Ha a user már be van lépve a GitHubra, egyetlen "Authorize" gombot kell megnyomnia.
  const result = await request.promptAsync({
    authorizationEndpoint: 'https://github.com/login/oauth/authorize',
  });

  if (result.type !== 'success') {
    return { ok: false, reason: result.type }; // 'cancel' / 'dismiss' / 'error'
  }

  const res = await fetch(EXCHANGE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: result.params.code,
      redirectUri: REDIRECT_URI,
      codeVerifier: request.codeVerifier,
    }),
  });
  const data = await res.json();

  if (!data.access_token) {
    return { ok: false, reason: data.error || 'no_token' };
  }
  await saveLogin(data);
  return { ok: true, token: data.access_token };
}

// ---------- 2) Device Flow (nincs backend) ----------
// onCode({ userCode, verificationUri }) – itt mutasd meg a usernek a kódot.

export async function signInWithDeviceFlow(onCode) {
  const start = await fetch('https://github.com/login/device/code', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: CLIENT_ID, scope: SCOPES.join(' ') }),
  }).then((r) => r.json());

  if (!start.device_code) return { ok: false, reason: start.error || 'start_failed' };

  if (onCode) onCode({ userCode: start.user_code, verificationUri: start.verification_uri });
  WebBrowser.openBrowserAsync(start.verification_uri);

  let interval = (start.interval || 5) * 1000;
  const deadline = Date.now() + start.expires_in * 1000;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, interval));

    const poll = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: CLIENT_ID,
        device_code: start.device_code,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      }),
    }).then((r) => r.json());

    if (poll.access_token) {
      await saveLogin(poll);
      return { ok: true, token: poll.access_token };
    }
    if (poll.error === 'authorization_pending') continue;
    if (poll.error === 'slow_down') {
      interval += 5000;
      continue;
    }
    return { ok: false, reason: poll.error || 'failed' }; // expired_token, access_denied...
  }
  return { ok: false, reason: 'timeout' };
}