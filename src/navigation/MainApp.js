import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { View, StatusBar, Animated, Easing, useWindowDimensions, AppState, Keyboard } from 'react-native';
import {
  loadAll,
  markThreadRead,
  markAllRead,
  createRepo,
  starRepo,
  unstarRepo,
  fetchOrgs,
  fetchGists,
  AuthError,
  ApiError,
} from '../../github';
import { appAlert } from '../components/AppAlert';
import { Header } from '../components/Header';
import { ListSheet } from '../components/ListSheet';
import { NewRepoModal } from '../components/NewRepoModal';
import { ProfileModal } from '../components/ProfileModal';
import { DetailSheet } from '../components/SettingsParts';
import { SleepingTab } from '../components/SleepingTab';
import { OCTOGIT_REPO } from '../config/constants';
import { INITIAL_NOTIFS, MOCK_GISTS, MOCK_ORGS, MOCK_USER, REPOS } from '../data/mock';
import { usePinnedRepos, useWatchedRepos } from '../hooks/useRepoLists';
import { tr, useLang } from '../i18n/index';
import { ExpoUpdates } from '../lib/optional';
import { CapsuleNav } from './CapsuleNav';
import { GlassLib } from '../lib/optional';
import { GhLinkContext } from './ghLinkContext';
import { GhIncomingLinks } from './ghLinks';
import { AboutScreen } from '../screens/AboutScreen';
import { GuideScreen } from '../screens/GuideScreen';
import { BoardScreen, fetchBoardNewest, loadBoardSeen, saveBoardSeen } from '../screens/BoardScreen';
import { ExploreScreen } from '../screens/ExploreScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { RepoScreen } from '../screens/RepoScreen';
import { RepoSettingsScreen } from '../screens/RepoSettingsScreen';
import { ReposScreen } from '../screens/ReposScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { OctoWrappedScreen } from '../screens/OctoWrappedScreen';
import { UpdateScreen } from '../screens/UpdateScreen';
import { BackupScreen } from '../screens/BackupScreen';
import { ThreadScreen } from '../screens/thread/ThreadScreen';
import { MeContext } from '../screens/thread/shared';
import { onDataChanged } from '../utils/dataEvents';
import { isWrappedUnlocked, loadWrappedSeen, saveWrappedSeen } from '../storage/wrapped';
import { armSnapshot, loadSnapshot, saveSnapshot } from '../storage/snapshot';
import { tokenReallyInvalid, unwatchRepo, watchRepo } from '../services/githubApi';
import {
  fetchLatestOctogit,
  otaFromManifest,
  UPDATE_TEST,
  UPDATE_TEST_OTA,
  verGt,
} from '../services/updates';
import {
  loadRestored,
  loadImportant,
  loadUpdateDismissed,
  saveRestored,
  saveImportant,
  saveUpdateDismissed,
} from '../storage/prefs';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { BottomExtraContext, HeaderInsetContext, TOP_INSET } from '../theme/insets';
import { appVersion, OTA_ENABLED } from '../utils/appInfo';
import { notifSheet } from '../utils/sheets';
import { fetchNotifs } from '../services/notifications';
import { LookContext, themedStyles } from '../theme/theme';
import { GhHost } from './ghNav';
import { Wallpaper } from '../components/Wallpaper';

// Az üveg ezt a tartalmat töri meg. Modulszinten dől el, így témaváltáskor nem épül újra a fa.
const ScreenSource = (GlassLib && GlassLib.GlassBackdropSource) || View;

export function MainApp({ token, onLogout }) {
  const { width } = useWindowDimensions();
  const { lang } = useLang();
  const look = React.useContext(LookContext);
  const bottomExtra = React.useContext(BottomExtraContext);
  const [repos, setRepos] = useState(token ? [] : REPOS);
  const [user, setUser] = useState(token ? null : MOCK_USER);
  const [notifs, setNotifs] = useState(token ? [] : INITIAL_NOTIFS);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [repoFilter, setRepoFilter] = useState('all');
  const [newRepoOpen, setNewRepoOpen] = useState(false);
  const [repoSettings, setRepoSettings] = useState(null);
  const { pinnedKeys, setPinnedKeys, togglePin } = usePinnedRepos();
  const { watched, setWatched } = useWatchedRepos(token);
  const [listSheet, setListSheet] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [wrappedHomeOpen, setWrappedHomeOpen] = useState(false);
  // Az új OctoWrapped értesítése a főoldalon: megjelenik, ha az idei év már megnyílt (dec. 16.) és még nem néztük meg.
  const [wrappedSeen, setWrappedSeen] = useState(null);
  const [clockTick, setClockTick] = useState(0);
  // Demó módban (nincs token) mindig megjelenik, dátumtól és mentéstől függetlenül; megnyitás után a munkamenetre eltűnik, újratöltéskor visszajön.
  const [demoWrappedSeen, setDemoWrappedSeen] = useState(false);
  useEffect(() => {
    let alive = true;
    loadWrappedSeen().then((v) => alive && setWrappedSeen((cur) => (cur === null ? v : Math.max(cur, v))));
    return () => {
      alive = false;
    };
  }, []);
  // Előtérbe lépéskor újraértékeljük (pl. éjfélkor megnyílt, miközben az app a háttérben volt).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setClockTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);
  const wrappedYear = useMemo(() => {
    const y = new Date().getFullYear();
    if (!token) return demoWrappedSeen ? null : y;
    return wrappedSeen !== null && isWrappedUnlocked(y) && wrappedSeen < y ? y : null;
  }, [token, demoWrappedSeen, wrappedSeen, clockTick]); // eslint-disable-line react-hooks/exhaustive-deps
  // A főoldali értesítés elhúzással törölhető: ugyanúgy az adott évre megnézettnek számít, mintha megnyitottuk volna.
  const dismissWrapped = () => {
    if (!token) {
      setDemoWrappedSeen(true);
      return;
    }
    const y = new Date().getFullYear();
    setWrappedSeen((cur) => (cur !== null && cur >= y ? cur : y));
    saveWrappedSeen(y);
  };
  // Bárhonnan megnyitjuk (értesítés vagy profilmenü), megnézettnek számít, és az értesítés eltűnik.
  useEffect(() => {
    if (!wrappedOpen && !wrappedHomeOpen) return;
    if (!token) {
      setDemoWrappedSeen(true); // demóban nem mentünk semmit
      return;
    }
    const y = new Date().getFullYear();
    if (!isWrappedUnlocked(y)) return;
    setWrappedSeen((cur) => (cur !== null && cur >= y ? cur : y));
    saveWrappedSeen(y);
  }, [wrappedOpen, wrappedHomeOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const [backupOpen, setBackupOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [repoView, setRepoView] = useState(null);
  const [threadView, setThreadView] = useState(null);
  const [importantIds, setImportantIds] = useState([]);
  const importantSet = useMemo(() => new Set(importantIds), [importantIds]);
  useEffect(() => {
    let alive = true;
    loadImportant().then((ids) => alive && setImportantIds((cur) => Array.from(new Set([...ids, ...cur]))));
    return () => {
      alive = false;
    };
  }, []);
  // „Kész” = az API szerint már látott (olvasott) értesítés. Ami olvasatlan (új vagy új hozzászólása van), az a listában marad.
  const [restoredIds, setRestoredIds] = useState([]);
  const restoredLoaded = useRef(false);
  useEffect(() => {
    let alive = true;
    loadRestored().then((ids) => {
      if (!alive) return;
      setRestoredIds((cur) => Array.from(new Set([...ids, ...cur])));
      restoredLoaded.current = true;
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (restoredLoaded.current) saveRestored(restoredIds.slice(-500));
  }, [restoredIds]);
  const removeRestored = (id) => setRestoredIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur));
  const doneSet = useMemo(() => {
    const restored = new Set(restoredIds);
    return new Set(
      notifs.filter((x) => !x.unread && !restored.has(String(x.id)) && !importantSet.has(String(x.id))).map((x) => String(x.id))
    );
  }, [notifs, restoredIds, importantSet]);
  // Ha egy visszaállított értesítésen új esemény történik, a kézi jelölés törlődik.
  useEffect(() => {
    const fresh = new Set(notifs.filter((x) => x.unread).map((x) => String(x.id)));
    setRestoredIds((cur) => (cur.some((id) => fresh.has(id)) ? cur.filter((id) => !fresh.has(id)) : cur));
  }, [notifs]);
  const toggleImportant = (n) => {
    const id = String(n.id);
    const becomes = !importantIds.includes(id);
    setImportantIds((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      saveImportant(next);
      return next;
    });
  };
  const toggleDone = (n, on) => {
    const id = String(n.id);
    const want = on === undefined ? !doneSet.has(id) : !!on;
    if (!want) {
      setRestoredIds((cur) => (cur.includes(id) ? cur : [...cur, id]));
      return;
    }
    if (importantIds.includes(id)) return;
    removeRestored(id);
    if (!n.unread) return;
    setNotifs((arr) => arr.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    if (token) markThreadRead(token, n.id).catch(() => load(true));
  };
  const openSheet = (sh) => (sh && sh.repo ? setRepoView(sh.repo) : setSelected(sh));

  const pagerRef = useRef(null);
  // A lapozó csak programból mozog (goTo), ezért a cél fül azonnal ismert: nem kell a görgetés minden képkockáját a JS szálra küldeni.
  // A `scrollX` tisztán natív: a fejléc feliratai és gombjai ebből, a JS szál érintése nélkül mozognak.
  const scrollX = useRef(new Animated.Value(0)).current;
  const position = useMemo(() => Animated.divide(scrollX, width), [scrollX, width]);
  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true }),
    [scrollX]
  );
  // Aktuális (cél) fül, megérkezett fül és a váltásra feliratkozók (fejléc, alsó sáv).
  const pageRef = useRef(0);
  const settledRef = useRef(0);
  const settleTimer = useRef(null);
  const subsRef = useRef(new Set());
  const pager = useMemo(
    () => ({
      get: () => pageRef.current,
      subscribe: (fn) => {
        subsRef.current.add(fn);
        return () => subsRef.current.delete(fn);
      },
    }),
    []
  );
  // Fülváltáskor a billentyűzet (a keresőé is) bezárul.
  useEffect(() => pager.subscribe(() => Keyboard.dismiss()), [pager]);
  // Az alsó sáv feliratainak pozíciója (fül egységben). Csak váltáskor, rövid ideig fut, külön figyelő nélkül.
  const navPos = useRef(new Animated.Value(0)).current;
  useEffect(() => () => clearTimeout(settleTimer.current), []);

  const loadBusy = useRef(false);
  const loadedFresh = useRef(false);
  const lastNotifSig = useRef('');
  // Csendes (háttér) frissítések között legalább ennyi időnek el kell telnie: a visszatéréskor és az időzítőnél
  // induló kérés így nem duplázódik, és nem ébreszti fel feleslegesen a rádiót.
  const lastLoadAt = useRef(0);
  const load = useCallback(
    async (silent) => {
      if (!token) return;
      const quiet = silent === true;
      // 'data': a saját módosítás utáni háttérfrissítés (teljes adat, de jelző és hibaüzenet nélkül)
      const bg = silent === 'data';
      if ((quiet || bg) && loadBusy.current) return;
      if (quiet && Date.now() - lastLoadAt.current < 45000) return;
      lastLoadAt.current = Date.now();
      loadBusy.current = true;
      if (!quiet && !bg) setRefreshing(true);
      try {
        const data = quiet ? { notifs: await fetchNotifs(token) } : await loadAll(token);
        // Teljes betöltésnél is az olvasottakkal együtt kérjük le; hiba esetén marad az eredeti lista.
        if (!quiet) data.notifs = await fetchNotifs(token).catch(() => data.notifs);
        const sig = JSON.stringify(data.notifs.map((x) => [x.id, x.unread, x.time, x.title, x.updatedAt]));
        if (!quiet || sig !== lastNotifSig.current) {
          lastNotifSig.current = sig;
          setNotifs(data.notifs);
        }
        if (!quiet) {
          // Változatlan adatnál a régi objektum marad, így a képernyők nem rajzolódnak újra fölöslegesen.
          const keep = (next) => (cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next);
          setUser(keep(data.user));
          setRepos(keep(data.repos));
          setLoadError('');
          loadedFresh.current = true;
          saveSnapshot(data);
        }
      } catch (e) {
        if (e instanceof AuthError || e.status === 401) {
          if (await tokenReallyInvalid(token)) {
            onLogout();
          } else if (!quiet && !bg) {
            setLoadError('Nem sikerült betölteni az adatokat. Húzd lefelé a frissítéshez.');
          }
        } else if (!quiet && !bg) {
          setLoadError('Nem sikerült betölteni az adatokat. Húzd lefelé a frissítéshez.');
        }
      } finally {
        loadBusy.current = false;
        if (!quiet && !bg) setRefreshing(false);
      }
    },
    [token, onLogout]
  );

  // Induláskor az utoljára mentett adat azonnal megjelenik, a friss betöltés a háttérben cseréli le.
  // Ha a friss adat már megérkezett, a mentett nem írja felül.
  useEffect(() => {
    if (!token) return undefined;
    armSnapshot();
    if (loadedFresh.current) return undefined;
    let alive = true;
    loadSnapshot().then((s) => {
      if (!alive || !s || loadedFresh.current) return;
      setRepos((cur) => (cur.length ? cur : s.repos));
      setUser((cur) => cur || s.user);
      setNotifs((cur) => (cur.length ? cur : s.notifs));
    });
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // Ha az app módosított valamit a GitHubon, a repólista és az értesítések többször egymás után frissülnek.
  useEffect(() => {
    if (!token) return undefined;
    return onDataChanged(() => load('data'));
  }, [token, load]);

  useEffect(() => {
    if (!token) return undefined;
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') load(true);
    }, 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') load(true);
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [token, load]);

  const [latestRel, setLatestRel] = useState(null);
  useEffect(() => {
    let dead = false;
    let last = 0;
    const run = async () => {
      last = Date.now();
      const r = await fetchLatestOctogit();
      if (!dead && r) setLatestRel(r);
    };
    const maybe = (gap) => {
      if (Date.now() - last >= gap) run();
    };
    run();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') maybe(25 * 60000);
    }, 30 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') maybe(10 * 60000);
    });
    return () => {
      dead = true;
      clearInterval(iv);
      sub.remove();
    };
  }, []);
  const [boardNewest, setBoardNewest] = useState(0);
  const [boardSeen, setBoardSeen] = useState(null);
  const boardSeenRef = useRef(0);
  useEffect(() => {
    let alive = true;
    loadBoardSeen().then((v) => {
      if (!alive) return;
      boardSeenRef.current = Math.max(boardSeenRef.current, v);
      setBoardSeen(boardSeenRef.current);
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!token) return undefined;
    let dead = false;
    let last = 0;
    const run = async () => {
      last = Date.now();
      const t = await fetchBoardNewest(token);
      if (!dead && t !== null) setBoardNewest((cur) => (t > cur ? t : cur));
    };
    const maybe = (gap) => {
      if (Date.now() - last >= gap) run();
    };
    run();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') maybe(8 * 60000);
    }, 10 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') maybe(3 * 60000);
    });
    return () => {
      dead = true;
      clearInterval(iv);
      sub.remove();
    };
  }, [token]);
  const boardNew = !!token && boardSeen !== null && boardNewest > boardSeen;
  const markBoardSeen = useCallback((ts) => {
    if (!ts) return;
    if (ts > boardSeenRef.current) {
      boardSeenRef.current = ts;
      saveBoardSeen(ts);
      setBoardSeen(ts);
    }
    setBoardNewest((cur) => (ts > cur ? ts : cur));
  }, []);
  const [ota, setOta] = useState(null);
  const [otaChecking, setOtaChecking] = useState(false);
  const [otaCheckedAt, setOtaCheckedAt] = useState(null);
  const checkOta = useCallback(async () => {
    if (!OTA_ENABLED) return null;
    setOtaChecking(true);
    try {
      const r = await ExpoUpdates.checkForUpdateAsync();
      const info = r && r.isAvailable ? otaFromManifest(r.manifest) : null;
      setOta((cur) => (cur && info && cur.id === info.id ? cur : info));
      setOtaCheckedAt(new Date());
      return info;
    } catch (e) {
      return null;
    } finally {
      setOtaChecking(false);
    }
  }, []);
  useEffect(() => {
    if (!OTA_ENABLED) return undefined;
    let last = Date.now();
    const maybe = (gap) => {
      if (Date.now() - last >= gap) {
        last = Date.now();
        checkOta();
      }
    };
    checkOta();
    const iv = setInterval(() => {
      if (AppState.currentState === 'active') maybe(25 * 60000);
    }, 30 * 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') maybe(10 * 60000);
    });
    return () => {
      clearInterval(iv);
      sub.remove();
    };
  }, [checkOta]);
  const testActive = UPDATE_TEST && __DEV__ && !token;
  const releaseNewer = !!latestRel && verGt(latestRel.tag, appVersion());
  const updateAvail = testActive || !!ota || releaseNewer;
  const shownRel = testActive ? UPDATE_TEST_OTA : ota || (releaseNewer ? latestRel : null);

  const [dismissedTag, setDismissedTag] = useState(null);
  useEffect(() => {
    let alive = true;
    loadUpdateDismissed().then((v) => alive && setDismissedTag(v));
    return () => {
      alive = false;
    };
  }, []);
  const updateBanner =
    updateAvail && !!shownRel && dismissedTag !== null && dismissedTag !== shownRel.tag ? shownRel : null;
  const [bannerExpanded, setBannerExpanded] = useState(true);
  const collapseBanner = useCallback(() => setBannerExpanded(false), []);
  const hasBanner = !!updateBanner;
  const capsuleTouch = useRef(false);
  const onCapsuleTouch = useCallback(() => {
    capsuleTouch.current = true;
  }, []);
  const onRootTouch = useCallback(() => {
    if (capsuleTouch.current) {
      capsuleTouch.current = false;
      return;
    }
    setBannerExpanded(false);
  }, []);
  useEffect(() => {
    if (!hasBanner || !bannerExpanded) return undefined;
    const t = setTimeout(() => setBannerExpanded(false), 5000);
    return () => clearTimeout(t);
  }, [hasBanner, bannerExpanded]);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [menuUpdateOpen, setMenuUpdateOpen] = useState(false);
  const openUpdateScreen = useCallback(() => setUpdateOpen(true), []);
  const openLatestRelease = useCallback(() => {
    setUpdateOpen(false);
    setMenuUpdateOpen(false);
    setProfileOpen(false);
    setTimeout(() => setRepoView({ ...OCTOGIT_REPO, relLatest: true }), 350);
  }, []);
  const installOta = useCallback(async () => {
    if (testActive) {
      await new Promise((r) => setTimeout(r, 1500));
      return;
    }
    await ExpoUpdates.fetchUpdateAsync();
    await ExpoUpdates.reloadAsync();
  }, [testActive]);
  const dismissUpdate = useCallback(() => {
    const tag = (shownRel && shownRel.tag) || '';
    setDismissedTag(tag);
    if (!testActive) saveUpdateDismissed(tag);
  }, [shownRel, testActive]);

  const [headerH, setHeaderH] = useState(TOP_INSET + 66);
  const onHeaderMeasure = useCallback((h) => setHeaderH((c) => (Math.abs(c - h) < 0.5 ? c : h)), []);

  const markAll = useCallback(() => {
    setNotifs((arr) => arr.map((n) => ({ ...n, unread: false })));
    if (token) markAllRead(token).catch(() => load(true));
  }, [token, load]);

  const starredSet = useMemo(
    () =>
      new Set(
        repos.filter((r) => r.scope.includes('starred')).map((r) => `${r.owner}/${r.name}`)
      ),
    [repos]
  );

  const allRepos = useMemo(() => {
    const wk = new Set(watched.map((r) => `${r.owner}/${r.name}`));
    const seen = new Set();
    const base = repos.map((r) => {
      const k = `${r.owner}/${r.name}`;
      seen.add(k);
      return wk.has(k) && !r.scope.includes('watching') ? { ...r, scope: [...r.scope, 'watching'] } : r;
    });
    return [...base, ...watched.filter((r) => !seen.has(`${r.owner}/${r.name}`))];
  }, [repos, watched]);

  const onRepoSaved = useCallback(
    (old, upd) => {
      const same = (r) => r.owner === old.owner && r.name === old.name;
      setRepos((prev) => prev.map((r) => (same(r) ? { ...r, name: upd.name, desc: upd.desc, isPrivate: upd.isPrivate, url: upd.url } : r)));
      if (upd.name !== old.name) {
        const ok = `${old.owner}/${old.name}`;
        const nk = `${old.owner}/${upd.name}`;
        setPinnedKeys((cur) => cur.map((k) => (k === ok ? nk : k)));
      }
    },
    [setPinnedKeys]
  );
  const onRepoDeleted = useCallback(
    (old) => {
      setRepos((prev) => prev.filter((r) => !(r.owner === old.owner && r.name === old.name)));
      setPinnedKeys((cur) => cur.filter((k) => k !== `${old.owner}/${old.name}`));
    },
    [setPinnedKeys]
  );

  const topLang = useMemo(() => {
    const count = {};
    repos.forEach((r) => {
      if (r.scope.includes('mine') && r.lang && r.lang !== '–') {
        count[r.lang] = (count[r.lang] || 0) + 1;
      }
    });
    const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return best || null;
  }, [repos]);

  const toggleStar = useCallback(
    (item) => {
      const full = `${item.owner}/${item.name}`;
      const same = (r) => `${r.owner}/${r.name}` === full;
      const wasStarred = starredSet.has(full);

      setRepos((prev) => {
        if (wasStarred) {
          return prev.flatMap((r) => {
            if (!same(r)) return [r];
            const scope = r.scope.filter((x) => x !== 'starred');
            return scope.length ? [{ ...r, scope }] : [];
          });
        }
        if (prev.some(same)) {
          return prev.map((r) => (same(r) ? { ...r, scope: [...r.scope, 'starred'] } : r));
        }
        return [
          ...prev,
          {
            id: String(item.id),
            owner: item.owner,
            name: item.name,
            desc: item.desc,
            lang: item.lang,
            stars: item.stars,
            forks: item.forks,
            updated: item.updated || '',
            isPrivate: false,
            scope: ['starred'],
            url: item.url,
          },
        ];
      });

      if (token) {
        const call = wasStarred ? unstarRepo : starRepo;
        call(token, item.owner, item.name).catch(() => {
          setLoadError('Nem sikerült a csillagozás. Húzd lefelé a frissítéshez.');
          load();
        });
      }
    },
    [starredSet, token, load]
  );
  const watchedSet = useMemo(
    () => new Set(allRepos.filter((r) => r.scope.includes('watching')).map((r) => `${r.owner}/${r.name}`)),
    [allRepos]
  );

  const toggleWatch = useCallback(
    (item) => {
      const full = `${item.owner}/${item.name}`;
      const same = (r) => `${r.owner}/${r.name}` === full;
      const was = watchedSet.has(full);
      const entry = {
        id: `w${item.id}`,
        owner: item.owner,
        name: item.name,
        desc: item.desc || '',
        lang: item.lang || '–',
        stars: item.stars || 0,
        forks: item.forks || 0,
        updated: item.updated || '',
        isPrivate: false,
        scope: ['watching'],
        url: item.url,
      };
      const apply = (on) => {
        if (on) {
          setWatched((cur) => (cur.some(same) ? cur : [...cur, entry]));
        } else {
          setWatched((cur) => cur.filter((r) => !same(r)));
          setRepos((prev) =>
            prev.flatMap((r) => {
              if (!same(r)) return [r];
              const scope = r.scope.filter((x) => x !== 'watching');
              return scope.length ? [{ ...r, scope }] : [];
            })
          );
        }
      };
      apply(!was);
      if (token) {
        const call = was ? unwatchRepo(token, item.owner, item.name) : watchRepo(token, item.owner, item.name);
        call.catch((e) => {
          apply(was);
          appAlert(
            tr('Figyelés'),
            `${tr('Nem sikerült módosítani a figyelést.')} (${e && e.status ? e.status : e && e.message ? e.message : '?'})\n${tr('Ehhez a GitHub-bejelentkezésnek kell a „notifications” vagy a „repo” jogosultság.')}`
          );
        });
      }
    },
    [watchedSet, token, setWatched]
  );
  const ghLinkCtx = useMemo(
    () => ({ token, starredSet, onToggleStar: toggleStar, watchedSet, onToggleWatch: toggleWatch }),
    [token, starredSet, toggleStar, watchedSet, toggleWatch]
  );

  const createNewRepo = useCallback(
    async ({ name, description, isPrivate }) => {
      try {
        let repo;
        if (token) {
          repo = await createRepo(token, { name, description, isPrivate });
        } else {
          const login = user ? user.login : 'octogit-demo';
          repo = {
            id: `new-${Date.now()}`,
            owner: login,
            name,
            desc: description,
            lang: '–',
            stars: 0,
            forks: 0,
            updated: 'most',
            isPrivate,
            scope: ['mine'],
            url: `https://github.com/${login}/${name}`,
          };
        }
        setRepos((prev) => [repo, ...prev]);
        setRepoFilter('all');
        setNewRepoOpen(false);
        return { ok: true };
      } catch (e) {
        if (e instanceof AuthError) {
          if (await tokenReallyInvalid(token)) {
            onLogout();
            return { ok: false, error: 'Lejárt a bejelentkezés.' };
          }
          return { ok: false, error: 'Nem sikerült létrehozni a repót.' };
        }
        if (e instanceof ApiError && e.status === 422) {
          return { ok: false, error: 'Ilyen nevű repód már van, vagy érvénytelen a név.' };
        }
        return { ok: false, error: 'Nem sikerült létrehozni a repót.' };
      }
    },
    [token, user, onLogout]
  );

  const openNewRepo = useCallback(() => setNewRepoOpen(true), []);

  const showList = useCallback(
    async (title, empty, loader) => {
      setListSheet({ title, empty, loading: true, items: [] });
      try {
        const items = await loader();
        setListSheet({ title, empty, loading: false, items });
      } catch (e) {
        if (e instanceof AuthError && (await tokenReallyInvalid(token))) {
          setListSheet(null);
          onLogout();
        } else {
          setListSheet({ title, empty: 'Nem sikerült betölteni.', loading: false, items: [] });
        }
      }
    },
    [onLogout, token]
  );

  const scrollToPos = (pos, animated) => {
    const node = pagerRef.current?.getNode?.() ?? pagerRef.current;
    node?.scrollTo({ x: pos * width, animated });
  };
  // Fülek: a Főoldal azonnal felépül, a többi rögtön utána, egyesével a háttérben (hogy az indulás ne akadjon).
  // Felépítés után a helyükön maradnak, és amíg nem látszanak, alszanak (lásd SleepingTab).
  const [opened, setOpened] = useState([true, false, false, false]);
  useEffect(() => {
    const next = opened.indexOf(false);
    if (next === -1) return undefined;
    const t = setTimeout(
      () => setOpened((cur) => cur.map((v, k) => v || k === next)),
      next === 1 ? 800 : 400
    );
    return () => clearTimeout(t);
  }, [opened]);
  const openedRef = useRef(opened);
  openedRef.current = opened;
  const goTo = (i, instant) => {
    const from = pageRef.current;
    const lo = Math.max(0, Math.min(from, i));
    const hi = Math.min(3, Math.max(from, i));
    let need = false;
    for (let k = lo; k <= hi; k += 1) if (!openedRef.current[k]) need = true;
    if (i !== from) {
      pageRef.current = i;
      subsRef.current.forEach((fn) => fn(i));
      // A "megérkezett" fül a csúszás végén áll át, így a váltás közben nem indul felesleges újrarajzolás.
      clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => {
        settledRef.current = pageRef.current;
      }, 380);
    }
    navPos.stopAnimation();
    if (instant) navPos.setValue(i);
    else Animated.timing(navPos, { toValue: i, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    // Ha minden érintett fül kész, csak görgetünk: nincs React-újrarajzolás, ami akaszthatná az animációt.
    if (!need) {
      scrollToPos(i, true);
      return;
    }
    // Ha valaki a háttérbetöltés vége előtt kattint, az érintett fülek azonnal felépülnek.
    setOpened((cur) => cur.map((v, k) => v || (k >= lo && k <= hi)));
    requestAnimationFrame(() => scrollToPos(i, true));
  };
  const isShown = (k) => () => settledRef.current === k;
  // Forgatáskor / szélességváltáskor a lapozó marad az aktuális fülön.
  useEffect(() => {
    if (pageRef.current) scrollToPos(pageRef.current, false);
  }, [width]); // eslint-disable-line react-hooks/exhaustive-deps

  const unread = notifs.filter((n) => n.unread).length;
  const openProfile = useCallback(() => setProfileOpen(true), []);

  const openNotif = (n) => {
    setNotifs((arr) => arr.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
    if (token && n.unread) markThreadRead(token, n.id).catch(() => load(true));
    if (!token) {
      setSelected(notifSheet(n));
      return;
    }
    const parts = String(n.repo || '').split('/');
    setThreadView({ notif: n, owner: parts[0], name: parts[1] });
  };

  const threadFallback = (info) => {
    const tv = threadView;
    setThreadView(null);
    if (!tv || !tv.notif) return;
    setTimeout(() => {
      if (info && info.relId) {
        setRepoView({ owner: tv.owner, name: tv.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false, relId: info.relId });
      } else {
        const sh = notifSheet(tv.notif);
        setSelected({ ...sh, url: (info && info.url) || sh.url });
      }
    }, 350);
  };

  const handleMenu = (key) => {
    if (key === 'update') {
      setMenuUpdateOpen(true);
      return;
    }
    if (key === 'backup') {
      setBackupOpen(true);
      return;
    }
    if (key === 'starred') {
      setProfileOpen(false);
      setTimeout(() => {
        setRepoFilter('starred');
        goTo(1);
      }, 350);
      return;
    }
    if (key === 'orgs') {
      showList('Szervezetek', 'Nem vagy tagja egy szervezetnek sem.', () =>
        token ? fetchOrgs(token) : Promise.resolve(MOCK_ORGS)
      );
    } else if (key === 'gists') {
      showList('Gist-ek', 'Még nincs gist-ed.', () =>
        token ? fetchGists(token) : Promise.resolve(MOCK_GISTS)
      );
    } else if (key === 'settings') {
      setSettingsOpen(true);
    } else if (key === 'guide') {
      setGuideOpen(true);
    } else if (key === 'about') {
      setAboutOpen(true);
    } else if (key === 'board') {
      setBoardOpen(true);
    } else if (key === 'wrapped') {
      setWrappedOpen(true);
    }
  };

  return (
    <MeContext.Provider value={(user && user.login) || ''}>
    <GhLinkContext.Provider value={ghLinkCtx}>
    <GhHost>
    <View style={styles.containerMain} onTouchStart={bannerExpanded ? onRootTouch : undefined}>
      <StatusBar barStyle={C.statusBar} backgroundColor={C.bg} />

      <Header
        position={position}
        pager={pager}
        width={width}
        onProfile={openProfile}
        onMarkAll={markAll}
        onAdd={openNewRepo}
        user={user}
        updateAvail={updateAvail}
        boardNew={boardNew}
        updateBanner={updateBanner}
        updateExpanded={bannerExpanded}
        onUpdatePress={openUpdateScreen}
        onUpdateDismiss={dismissUpdate}
        onUpdateCollapse={collapseBanner}
        onMeasure={onHeaderMeasure}
        notice={loadError}
        onCapsuleTouch={onCapsuleTouch}
      />

      <HeaderInsetContext.Provider value={headerH}>
      <ScreenSource name="screen" style={[sharedStyles.flex, { backgroundColor: C.bg }]}>
        <Wallpaper />
      <Animated.ScrollView
        ref={pagerRef}
        style={sharedStyles.flex}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={onScroll}
      >
        <View style={{ width }}>
          <SleepingTab
            isVisible={isShown(0)}
            delay={600}
            deps={[allRepos, notifs, doneSet, importantSet, pinnedKeys, refreshing, lang, token, width, look, bottomExtra, wrappedYear]}
            render={() => (
              <HomeScreen
                repos={allRepos}
                notifs={notifs}
                onOpen={openSheet}
                onOpenNotif={openNotif}
                onToggleDone={toggleDone}
                doneSet={doneSet}
                onToggleImportant={toggleImportant}
                importantSet={importantSet}
                onSeeRepos={() => goTo(1)}
                onSeeNotifs={() => goTo(2)}
                refreshing={refreshing}
                onRefresh={token ? load : undefined}
                pinnedKeys={pinnedKeys}
                onTogglePin={togglePin}
                wrappedYear={wrappedYear}
                onOpenWrapped={() => setWrappedHomeOpen(true)}
                onDismissWrapped={dismissWrapped}
              />
            )}
          />
        </View>
        <View style={{ width }}>
          {opened[1] ? (
            <SleepingTab
              isVisible={isShown(1)}
              delay={800}
              deps={[allRepos, repoFilter, refreshing, lang, token, width, look, bottomExtra]}
              render={() => (
                <ReposScreen
                  repos={allRepos}
                  filter={repoFilter}
                  onFilter={setRepoFilter}
                  onOpen={openSheet}
                  onSettings={setRepoSettings}
                  onToggleWatch={toggleWatch}
                  onToggleStar={toggleStar}
                  refreshing={refreshing}
                  onRefresh={token ? load : undefined}
                />
              )}
            />
          ) : null}
        </View>
        <View style={{ width }}>
          {opened[2] ? (
            <SleepingTab
              isVisible={isShown(2)}
              delay={1000}
              deps={[notifs, doneSet, importantSet, refreshing, lang, token, width, look, bottomExtra]}
              render={() => (
                <NotificationsScreen
                  notifs={notifs}
                  onOpenNotif={openNotif}
                  onToggleDone={toggleDone}
                  doneSet={doneSet}
                  onToggleImportant={toggleImportant}
                  importantSet={importantSet}
                  refreshing={refreshing}
                  onRefresh={token ? load : undefined}
                />
              )}
            />
          ) : null}
        </View>
        <View style={{ width }}>
          {opened[3] ? (
            <SleepingTab
              isVisible={isShown(3)}
              delay={1200}
              deps={[user, starredSet, watchedSet, lang, token, width, look, bottomExtra]}
              render={() => (
                <ExploreScreen
                  token={token}
                  login={user ? user.login : null}
                  starredSet={starredSet}
                  watchedSet={watchedSet}
                  onToggleStar={toggleStar}
                  onToggleWatch={toggleWatch}
                  onOpen={openSheet}
                />
              )}
            />
          ) : null}
        </View>
      </Animated.ScrollView>
      </ScreenSource>
      </HeaderInsetContext.Provider>

      <CapsuleNav
        position={navPos}
        onSelect={(i) => goTo(i)}
        unread={unread}
        getPos={pager.get}
        onScrubEnd={(i) => goTo(i, true)}
        pager={pager}
        width={width}
      />
      <ProfileModal
        user={user || MOCK_USER}
        visible={profileOpen}
        onClose={() => setProfileOpen(false)}
        onLogout={onLogout}
        onMenu={handleMenu}
        updateAvail={updateAvail}
        boardNew={boardNew}
      >
        <ListSheet page data={listSheet} onClose={() => setListSheet(null)} />
        <AboutScreen
          visible={aboutOpen}
          token={token}
          starredSet={starredSet}
          onToggleStar={toggleStar}
          onOpenRepo={(it) => {
            setAboutOpen(false);
            setProfileOpen(false);
            setTimeout(
              () =>
                setRepoView({
                  owner: it.owner,
                  name: it.name,
                  desc: it.desc,
                  lang: it.lang,
                  stars: it.stars,
                  forks: it.forks,
                  isPrivate: false,
                  url: it.url,
                }),
              350
            );
          }}
          onClose={() => setAboutOpen(false)}
        />
        <GuideScreen visible={guideOpen} onClose={() => setGuideOpen(false)} />
        <BoardScreen
          visible={boardOpen}
          token={token}
          user={user}
          onSeen={markBoardSeen}
          onClose={() => setBoardOpen(false)}
        />
        <OctoWrappedScreen
          visible={wrappedOpen}
          token={token}
          user={user}
          onOpenRepo={(it) => {
            setWrappedOpen(false);
            setProfileOpen(false);
            setTimeout(
              () => setRepoView({ owner: it.owner, name: it.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false }),
              350
            );
          }}
          onClose={() => setWrappedOpen(false)}
        />
        <SettingsScreen
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          user={user}
        />
        <BackupScreen visible={backupOpen} onClose={() => setBackupOpen(false)} />
        {/* A menüből nyíló Frissítés oldal a menü fölött van, visszalépve a menübe térsz. */}
        <UpdateScreen
          visible={menuUpdateOpen}
          onClose={() => setMenuUpdateOpen(false)}
          update={shownRel}
          checking={otaChecking}
          checkedAt={otaCheckedAt}
          onCheck={checkOta}
          onInstall={installOta}
          onOpenRelease={openLatestRelease}
        />
      </ProfileModal>
      {/* A főoldali értesítésből nyíló OctoWrapped (a profilmenüs példány a ProfileModalban van, az csak ott látszik). */}
      <OctoWrappedScreen
        visible={wrappedHomeOpen}
        token={token}
        user={user}
        onOpenRepo={(it) => {
          setWrappedHomeOpen(false);
          setTimeout(
            () => setRepoView({ owner: it.owner, name: it.name, desc: '', lang: '', stars: null, forks: null, isPrivate: false }),
            350
          );
        }}
        onClose={() => setWrappedHomeOpen(false)}
      />
      <UpdateScreen
        visible={updateOpen}
        onClose={() => setUpdateOpen(false)}
        update={shownRel}
        checking={otaChecking}
        checkedAt={otaCheckedAt}
        onCheck={checkOta}
        onInstall={installOta}
        onOpenRelease={openLatestRelease}
      />
      <DetailSheet selected={selected} onClose={() => setSelected(null)} />
      {!!threadView && (
        <ThreadScreen
          target={threadView}
          token={token}
          onClose={() => setThreadView(null)}
          onFallback={threadFallback}
          onChanged={() => load(true)}
        />
      )}
      {!!repoView && (
        <RepoScreen repo={repoView} token={token} starredSet={starredSet} onToggleStar={toggleStar} onClose={() => setRepoView(null)} onRepoSaved={onRepoSaved} onRepoDeleted={onRepoDeleted} />
      )}
      {!!repoSettings && (
        <RepoSettingsScreen
          repo={repoSettings}
          token={token}
          onClose={() => setRepoSettings(null)}
          onSaved={onRepoSaved}
          onDeleted={onRepoDeleted}
        />
      )}
      <NewRepoModal
        visible={newRepoOpen}
        onClose={() => setNewRepoOpen(false)}
        onCreate={createNewRepo}
      />
      <GhIncomingLinks onNotifications={() => goTo(2)} />
    </View>
    </GhHost>
    </GhLinkContext.Provider>
    </MeContext.Provider>
  );
}

const styles = themedStyles(() => ({
  containerMain: { flex: 1, backgroundColor: C.bg },
}));