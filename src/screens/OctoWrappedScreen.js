import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  PanResponder,
  Pressable,
  Share,
  Platform,
  StatusBar,
  StyleSheet,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { AppModal as Modal } from '../components/glass/GlassLayer';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { T2, useLang } from '../i18n/index';
import { fetchYearStats } from '../services/wrappedApi';
import { isM3 } from '../theme/theme';
import { getWrappedYear, getWrappedYears, isWrappedUnlocked, sumMap, topList, wrappedUnlockDate } from '../storage/wrapped';

const DUR = 6500; // egy dia hossza (ms), tartásra megáll

// Spotify Wrapped-szerű, telített színpárok: [háttér eleje, háttér vége], szöveg, kiemelés.
export const PAL = {
  intro: { from: '#1DB954', to: '#128a3c', fg: '#0b0b0b', acc: '#ffffff', shape: 0 },
  opens: { from: '#F037A5', to: '#b81a78', fg: '#2a0a3a', acc: '#CDF564', shape: 1 },
  top: { from: '#7358FF', to: '#3a1fb8', fg: '#CDF564', acc: '#ffffff', shape: 2 },
  top5: { from: '#FF6437', to: '#d63a10', fg: '#ffffff', acc: '#1a1a1a', shape: 3 },
  issues: { from: '#CDF564', to: '#9fd42c', fg: '#0b0b0b', acc: '#7358FF', shape: 4 },
  prs: { from: '#509BF5', to: '#1e5fc2', fg: '#0b0b0b', acc: '#ffffff', shape: 5 },
  comments: { from: '#E8115B', to: '#9b0b3d', fg: '#ffffff', acc: '#FFD2D7', shape: 1 },
  persona: { from: '#B49BC8', to: '#7b5aa0', fg: '#1a0a2e', acc: '#ffffff', shape: 2 },
  summary: { from: '#1b1b1b', to: '#000000', fg: '#ffffff', acc: '#1DB954', shape: 0 },
  empty: { from: '#7358FF', to: '#3a1fb8', fg: '#ffffff', acc: '#CDF564', shape: 3 },
  locked: { from: '#1DB954', to: '#128a3c', fg: '#0b0b0b', acc: '#ffffff', shape: 0 },
  wait: { from: '#1DB954', to: '#128a3c', fg: '#0b0b0b', acc: '#ffffff', shape: 0 },
};

// Dísz-alakzatok: [szög°, távolság a középponttól (a magasság törtje), sugár (a szélesség törtje), 'f' kitöltött | 's' körvonal, 'a' kiemelés | 'f' szövegszín, átlátszóság]
const SHAPES = [
  [[-50, 0.4, 0.55, 'f', 'a', 0.9], [140, 0.4, 0.45, 'f', 'f', 0.1], [15, 0.33, 0.22, 's', 'a', 0.8]],
  [[-130, 0.42, 0.5, 'f', 'a', 0.85], [40, 0.4, 0.6, 'f', 'f', 0.08], [-20, 0.3, 0.2, 's', 'f', 0.4]],
  [[-60, 0.44, 0.48, 's', 'a', 0.7], [120, 0.38, 0.55, 'f', 'a', 0.25], [-170, 0.3, 0.25, 'f', 'f', 0.15]],
  [[-40, 0.4, 0.6, 'f', 'a', 0.2], [150, 0.42, 0.5, 'f', 'f', 0.12], [60, 0.3, 0.18, 's', 'f', 0.5]],
  [[-120, 0.4, 0.5, 'f', 'a', 0.9], [30, 0.42, 0.55, 'f', 'f', 0.08], [-10, 0.34, 0.2, 's', 'a', 0.6]],
  [[-70, 0.42, 0.45, 'f', 'f', 0.12], [110, 0.4, 0.6, 'f', 'a', 0.55], [-165, 0.32, 0.22, 's', 'f', 0.45]],
];

const isLightColor = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
};

const spaced = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

function Gradient({ id, from, to, style, diag, w, h }) {
  const W = w || '100%';
  const H = h || '100%';
  return (
    <Svg style={style} width={W} height={H}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2={diag ? '1' : '0'} y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width={W} height={H} fill={`url(#${id})`} />
    </Svg>
  );
}

// Gradiensű doboz, ami a tényleges méretét méri: a tartalom (szöveg) későbbi átméretezésekor sem marad ki belőle darab.
// Mögötte tömör szín van, így semmi sem lehet átlátszó.
function GradientCard({ id, from, to, style, children }) {
  const [sz, setSz] = useState(null);
  return (
    <View
      style={[style, { backgroundColor: to }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSz((p) => (p && p.w === width && p.h === height ? p : { w: width, h: height }));
      }}
    >
      {sz && <Gradient id={id} from={from} to={to} w={sz.w} h={sz.h} diag style={StyleSheet.absoluteFill} />}
      {children}
    </View>
  );
}

// gw / gh: az alakzatok méretének alapja (alapból a felület mérete). Kisebb felületen (pl. a főoldali kártya) a teljes képernyő
// méretének arányosan kicsinyített értékét kapja, így a körök a felülethez képest ugyanakkorák, mint a wrapped diáján.
export function Backdrop({ pal, w, h, gw, gh }) {
  const GW = gw || w;
  const GH = gh || h;
  const spin = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 90000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    Animated.timing(pop, { toValue: 1, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    return () => loop.stop();
  }, [spin, pop]);
  const S = Math.max(w, h) * 1.45;
  const shapes = SHAPES[pal.shape % SHAPES.length];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Gradient id={`bg${pal.shape}${pal.from.slice(1)}`} from={pal.from} to={pal.to} diag w={w} h={h} style={StyleSheet.absoluteFill} />
      <Animated.View
        style={{
          position: 'absolute',
          left: (w - S) / 2,
          top: (h - S) / 2,
          width: S,
          height: S,
          opacity: pop,
          transform: [
            { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
            { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
          ],
        }}
      >
        <Svg width={S} height={S}>
          {shapes.map(([a, d, r, kind, col, op], i) => {
            const rad = (a * Math.PI) / 180;
            const cx = S / 2 + Math.cos(rad) * d * GH;
            const cy = S / 2 + Math.sin(rad) * d * GH;
            const color = col === 'a' ? pal.acc : pal.fg;
            return kind === 'f' ? (
              <Circle key={i} cx={cx} cy={cy} r={r * GW} fill={color} opacity={op} />
            ) : (
              <Circle key={i} cx={cx} cy={cy} r={r * GW} fill="none" stroke={color} strokeWidth={Math.max(10 * (GW / w), GW * 0.04)} opacity={op} />
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}

// Elem becsúszása és felbukkanása (a dia újraépítésekor újra lejátszódik).
function Rise({ delay = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 560, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

function CountUp({ to, style, delay = 300 }) {
  const v = useRef(new Animated.Value(0)).current;
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(v, { toValue: to, duration: 1400, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [v, to, delay]);
  return (
    <Text style={style} adjustsFontSizeToFit numberOfLines={1}>
      {spaced(n)}
    </Text>
  );
}

const PERSONAS = {
  explorer: {
    icon: 'compass-outline',
    name: () => T2('A Felfedező', 'The Explorer'),
    desc: () => T2('Mindent látni akarsz: több repót jársz be, mint a legtöbben.', 'You want to see everything: you wander through more repos than most.'),
  },
  hunter: {
    icon: 'bug-outline',
    name: () => T2('A Hibavadász', 'The Bug Hunter'),
    desc: () => T2('Ha valami nem stimmel, te észreveszed, és be is jelented.', 'If something is off, you notice it and you report it.'),
  },
  builder: {
    icon: 'git-pull-request-outline',
    name: () => T2('Az Építő', 'The Builder'),
    desc: () => T2('Nem csak nézed a kódot, hanem hozzá is teszel.', 'You do not just read the code, you add to it.'),
  },
  talker: {
    icon: 'chatbubbles-outline',
    name: () => T2('A Beszélgető', 'The Talker'),
    desc: () => T2('A jó ötletek beszélgetésből születnek, és te minden vitában ott vagy.', 'Good ideas come from conversation, and you are in every thread.'),
  },
};

const pickPersona = (views, issues, prs, comments) => {
  const score = { explorer: views / 10, hunter: issues, builder: prs * 2, talker: comments / 3 };
  let best = 'explorer';
  Object.keys(score).forEach((k) => {
    if (score[k] > score[best]) best = k;
  });
  return best;
};

const splitRepo = (repo) => {
  const [owner, name] = String(repo || '').split('/');
  return { owner: owner || '', name: name || '' };
};

// Év végi összefoglaló, Spotify Wrapped stílusban: teljes képernyős, színes diák, koppintással léptethető.
export function OctoWrappedScreen({ visible, onClose, token, user, onOpenRepo }) {
  useLang();
  const { width: w, height: h } = useWindowDimensions();
  // A „most” a megnyitáskor dől el: az idei év csak december 16-tól látható.
  const now = useMemo(() => new Date(), [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  const thisYear = now.getFullYear();
  const thisUnlocked = isWrappedUnlocked(thisYear, now);
  const [year, setYear] = useState(thisYear);
  const [ready, setReady] = useState(false); // az elérhető évek betöltődtek
  const locked = ready && !isWrappedUnlocked(year, now);
  const [local, setLocal] = useState(null);
  const [api, setApi] = useState(null);
  const [loading, setLoading] = useState(false);
  const [idx, setIdx] = useState(0);
  const [years, setYears] = useState([]); // csak azok az évek, amikben használtad az appot, és már megnyíltak
  const [box, setBox] = useState(null); // a gyökér tényleges mérete (a rendszersávok alatti terület is)
  const W = box ? box.w : w;
  const H = box ? box.h : h;
  const login = user && user.login;

  useEffect(() => {
    if (!visible) return undefined;
    let dead = false;
    setReady(false);
    getWrappedYears().then((list) => {
      if (dead) return;
      // Csak a már megnyílt évek: az idei december 16-ig nem szerepel (a korábbi évek igen).
      const open = list.filter((y) => isWrappedUnlocked(y, now));
      const all = Array.from(new Set(thisUnlocked ? [...open, thisYear] : open)).sort((a, b) => a - b);
      setYears(all);
      // Ha a kiválasztott év nem elérhető, a legutolsó elérhetőre ugrik; ha nincs ilyen, jön a „hamarosan” dia.
      setYear((y) => (all.indexOf(y) >= 0 ? y : all.length ? all[all.length - 1] : thisYear));
      setReady(true);
    });
    return () => {
      dead = true;
    };
  }, [visible, thisYear, thisUnlocked, now]);

  useEffect(() => {
    if (!visible) return undefined;
    let dead = false;
    setLocal(null);
    setApi(null);
    setIdx(0);
    // Amíg az év nem nyílt meg (vagy még töltődik a lista), semmilyen statisztikát nem olvasunk be és nem kérünk le.
    if (!ready || locked) {
      setLoading(false);
      return undefined;
    }
    getWrappedYear(year).then((v) => !dead && setLocal(v));
    if (token && login) {
      setLoading(true);
      fetchYearStats(token, login, year)
        .then((r) => !dead && setApi(r))
        .catch(() => {})
        .then(() => !dead && setLoading(false));
    } else {
      setLoading(false);
    }
    return () => {
      dead = true;
    };
  }, [visible, year, token, login, ready, locked]);

  const data = useMemo(() => {
    const views = (local && local.views) || {};
    const issuesApi = api && api.issues;
    const prsApi = api && api.prs;
    const issuesMap = issuesApi ? issuesApi.counts : (local && local.issues) || {};
    const prsMap = prsApi ? prsApi.counts : (local && local.prs) || {};
    const comments = (local && local.comments) || {};
    return {
      views,
      issuesMap,
      prsMap,
      comments,
      viewsTotal: sumMap(views),
      issuesTotal: issuesApi ? issuesApi.total : sumMap(issuesMap),
      prsTotal: prsApi ? prsApi.total : sumMap(prsMap),
      commentsTotal: sumMap(comments),
      distinct: Object.keys(views).length,
      issuesFromApi: !!issuesApi,
      prsFromApi: !!prsApi,
      apiMissing: !!token && !loading && !!api && (!api.issues || !api.prs),
    };
  }, [local, api, token, loading]);

  const slides = useMemo(() => {
    const d = data;
    if (!ready) return [{ kind: 'wait' }];
    if (locked) return [{ kind: 'locked' }];
    const list = [{ kind: 'intro' }];
    const any = d.viewsTotal + d.issuesTotal + d.prsTotal + d.commentsTotal > 0;
    if (!any) {
      list.push({ kind: 'empty' });
      return list;
    }
    if (d.viewsTotal > 0) {
      list.push({ kind: 'opens' });
      list.push({ kind: 'top' });
      if (d.distinct > 1) list.push({ kind: 'top5' });
    }
    if (d.issuesTotal > 0) list.push({ kind: 'issues' });
    if (d.prsTotal > 0) list.push({ kind: 'prs' });
    if (d.commentsTotal > 0) list.push({ kind: 'comments' });
    list.push({ kind: 'persona' });
    list.push({ kind: 'summary' });
    return list;
  }, [data, ready, locked]);

  const persona = pickPersona(data.viewsTotal, data.issuesTotal, data.prsTotal, data.commentsTotal);
  const top5 = useMemo(() => topList(data.views, 5), [data.views]);

  // ---- léptetés, időzítő, tartás ----
  const progress = useRef(new Animated.Value(0)).current;
  const anim = useRef(null);
  const ctl = useRef({});
  const hold = useRef({ t: 0, x: 0, v: 0 });
  ctl.current = { idx, len: slides.length, loading, onClose, w: W };

  const startTimer = (from) => {
    if (anim.current) anim.current.stop();
    const c = ctl.current;
    const last = c.idx >= c.len - 1;
    if (c.loading || last) {
      progress.setValue(last && !c.loading ? 1 : 0);
      return;
    }
    progress.setValue(from);
    anim.current = Animated.timing(progress, { toValue: 1, duration: DUR * (1 - from), easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => {
      if (finished) setIdx((i) => Math.min(i + 1, ctl.current.len - 1));
    });
  };

  useEffect(() => {
    if (!visible) return undefined;
    startTimer(0);
    return () => {
      if (anim.current) anim.current.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, idx, loading, slides.length]);

  const tap = (x) => {
    const c = ctl.current;
    if (c.loading) return;
    if (x < c.w * 0.3) {
      if (c.idx > 0) setIdx(c.idx - 1);
      else startTimer(0);
    } else if (c.idx < c.len - 1) {
      setIdx(c.idx + 1);
    }
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        hold.current.t = Date.now();
        hold.current.x = e.nativeEvent.pageX;
        progress.stopAnimation((v) => {
          hold.current.v = v;
        });
      },
      onPanResponderRelease: (e, g) => {
        const held = Date.now() - hold.current.t;
        if (g.dy > 110 && Math.abs(g.dx) < 70) {
          ctl.current.onClose();
          return;
        }
        if (held < 260 && Math.abs(g.dx) < 14 && Math.abs(g.dy) < 14) tap(hold.current.x);
        else startTimer(hold.current.v);
      },
      onPanResponderTerminate: () => startTimer(hold.current.v),
    })
  ).current;

  const open = (repo) => {
    const { owner, name } = splitRepo(repo);
    if (owner && name && onOpenRepo) onOpenRepo({ owner, name });
  };

  const share = () => {
    const lines = [
      `OctoWrapped ${year}`,
      `${T2('Megnyitás', 'Opens')}: ${data.viewsTotal}`,
      `Issue: ${data.issuesTotal}`,
      `PR: ${data.prsTotal}`,
      `${T2('Komment', 'Comments')}: ${data.commentsTotal}`,
      top5.length ? `${T2('Top repóm', 'Top repo')}: ${top5[0].repo}` : '',
      `${T2('OctoGit típusom', 'My OctoType')}: ${PERSONAS[persona].name()}`,
    ].filter(Boolean);
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  const slide = slides[Math.min(idx, slides.length - 1)];
  const pal = PAL[slide.kind];
  const top = Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 6;
  const fg = pal.fg;
  const acc = pal.acc;

  const pre = (txt, d = 0) => (
    <Rise delay={d}>
      <Text style={[st.pre, { color: fg }]}>{txt}</Text>
    </Rise>
  );
  const post = (txt, d = 0) => (
    <Rise delay={d}>
      <Text style={[st.post, { color: fg }]}>{txt}</Text>
    </Rise>
  );
  const small = (txt, d = 0, op = 0.75) => (
    <Rise delay={d}>
      <Text style={[st.small, { color: fg, opacity: op }]}>{txt}</Text>
    </Rise>
  );
  const m3 = isM3();
  const pillBtn = (label, icon, onPress, solid) => (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [st.pill, { backgroundColor: solid ? fg : m3 ? fg + '2e' : 'transparent', borderColor: fg, opacity: pressed ? 0.7 : 1 }, m3 && { borderWidth: 0 }]}
    >
      <Ionicons name={icon} size={18} color={solid ? pal.from : fg} />
      <Text style={[st.pillText, { color: solid ? pal.from : fg }]}>{label}</Text>
    </Pressable>
  );

  const mostLine = (map, unit) => {
    const t = topList(map, 1)[0];
    return t ? T2(`Legtöbbet ide: ${t.repo} (${t.n} ${unit})`, `Most of them in ${t.repo} (${t.n} ${unit})`) : '';
  };

  // Az évszám mérete a képernyő szélességéhez igazodik (nem a rendszer betűméretéhez), negatív betűköz nélkül,
  // így a szám egyik oldalon sem lóg ki és nem vágódik le.
  const yearSize = Math.floor(Math.min(150, (W - 56) / 2.8));
  const yearText = () => (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[st.year, { color: fg, fontSize: yearSize, lineHeight: Math.round(yearSize * 1.25), paddingRight: 6 }]}
    >
      {year}
    </Text>
  );
  const daysLeft = Math.max(1, Math.ceil((wrappedUnlockDate(thisYear).getTime() - now.getTime()) / 86400000));

  const renderBody = () => {
    switch (slide.kind) {
      case 'wait':
        return null;
      case 'locked':
        return (
          <>
            <Rise>
              <Text style={[st.brand, { color: fg }]}>OCTOWRAPPED</Text>
            </Rise>
            <Rise delay={120}>{yearText()}</Rise>
            {post(T2(`Az éved összefoglalója december 16-án érkezik.`, `Your year in review arrives on December 16.`), 300)}
            {small(T2(`Még ${daysLeft} nap.`, daysLeft === 1 ? '1 day to go.' : `${daysLeft} days to go.`), 600)}
          </>
        );
      case 'intro':
        return (
          <>
            <Rise>
              <Text style={[st.brand, { color: fg }]}>OCTOWRAPPED</Text>
            </Rise>
            <Rise delay={120}>
              {yearText()}
            </Rise>
            {post(T2('Az éved a GitHubon, az OctoGit szemszögéből.', 'Your year on GitHub, through OctoGit.'), 300)}
            <Rise delay={500} style={{ marginTop: 28 }}>
              {loading ? (
                <View style={st.loadRow}>
                  <ActivityIndicator color={fg} />
                  <Text style={[st.small, { color: fg, marginLeft: 10 }]}>{T2('Összegyűjtjük az éved…', 'Collecting your year…')}</Text>
                </View>
              ) : (
                <Text style={[st.small, { color: fg }]}>{T2('Koppints a folytatáshoz', 'Tap to continue')}</Text>
              )}
            </Rise>
            <Rise delay={650} style={st.yearRow}>
              {years.length > 1 &&
                years.map((y) => (
                <Pressable
                  key={y}
                  onPress={() => setYear(y)}
                  style={[st.yearChip, { borderColor: fg, backgroundColor: y === year ? fg : m3 ? fg + '2e' : 'transparent' }, m3 && { borderWidth: 0 }]}
                >
                  <Text style={[st.yearChipText, { color: y === year ? pal.from : fg }]}>{y}</Text>
                </Pressable>
              ))}
            </Rise>
            {!thisUnlocked && small(T2(`Az ${thisYear} OctoWrapped december 16-án érkezik.`, `OctoWrapped ${thisYear} arrives on December 16.`), 800, 0.7)}
            {data.apiMissing && small(T2('A GitHub adatait most nem sikerült lekérni, ezért az app saját számlálóit látod.', 'GitHub data could not be loaded, so you see the app’s own counters.'), 800, 0.6)}
          </>
        );
      case 'opens':
        return (
          <>
            {pre(T2('Idén', 'This year'))}
            <Rise delay={150}>
              <CountUp to={data.viewsTotal} style={[st.big, { color: acc }]} />
            </Rise>
            {post(T2('alkalommal nyitottál meg repót az OctoGitben.', 'times you opened a repo in OctoGit.'), 500)}
            {small(
              T2(`${data.distinct} különböző repót böngésztél át.`, `You browsed ${data.distinct} different repos.`),
              800
            )}
            {year !== thisYear &&
              small(T2('A számlálás az OctoWrapped bevezetésétől indul, korábbi évek üresek lehetnek.', 'Counting started when OctoWrapped was added, so earlier years may be empty.'), 1000, 0.55)}
          </>
        );
      case 'top': {
        const t = top5[0];
        const { owner, name } = splitRepo(t && t.repo);
        return (
          <>
            {pre(T2('A legnagyobb kedvenced', 'Your biggest favorite'))}
            <Rise delay={250}>
              <Text style={[st.repoOwner, { color: fg }]} numberOfLines={1}>
                {owner}/
              </Text>
              <Text style={[st.repoName, { color: acc }]} adjustsFontSizeToFit numberOfLines={2}>
                {name}
              </Text>
            </Rise>
            {post(T2(`${t.n} alkalommal nyitottad meg.`, `You opened it ${t.n} times.`), 650)}
            <Rise delay={900} style={{ marginTop: 26, alignItems: 'flex-start' }}>
              {pillBtn(T2('Megnyitás', 'Open it'), 'open-outline', () => open(t.repo), true)}
            </Rise>
          </>
        );
      }
      case 'top5':
        return (
          <>
            {pre(T2('A top 5 repód', 'Your top 5 repos'))}
            <View style={{ marginTop: 22 }}>
              {top5.map((x, i) => {
                const { owner, name } = splitRepo(x.repo);
                return (
                  <Rise key={x.repo} delay={250 + i * 140} style={st.row}>
                    <Text style={[st.rank, { color: acc }]}>{i + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={[st.rowName, { color: fg }]}>
                        {name}
                      </Text>
                      <Text numberOfLines={1} style={[st.rowOwner, { color: fg }]}>
                        {owner}
                      </Text>
                    </View>
                    <Text style={[st.rowN, { color: fg }]}>{x.n}</Text>
                  </Rise>
                );
              })}
            </View>
          </>
        );
      case 'issues':
        return (
          <>
            {pre(T2('Hibavadász üzemmód', 'Bug hunter mode'))}
            <Rise delay={150}>
              <CountUp to={data.issuesTotal} style={[st.big, { color: acc }]} />
            </Rise>
            {post(T2('issue-t hoztál létre.', 'issues created.'), 500)}
            {small(mostLine(data.issuesMap, 'issue'), 800)}
            {!data.issuesFromApi && small(T2('Csak az appból küldött issue-k.', 'Only issues sent from this app.'), 1000, 0.55)}
          </>
        );
      case 'prs':
        return (
          <>
            {pre(T2('Építkeztél', 'You built things'))}
            <Rise delay={150}>
              <CountUp to={data.prsTotal} style={[st.big, { color: acc }]} />
            </Rise>
            {post(T2('pull requestet küldtél.', 'pull requests sent.'), 500)}
            {small(mostLine(data.prsMap, 'PR'), 800)}
            {!data.prsFromApi && small(T2('Csak az appból küldött pull requestek.', 'Only pull requests sent from this app.'), 1000, 0.55)}
          </>
        );
      case 'comments':
        return (
          <>
            {pre(T2('Sokat beszéltél', 'You talked a lot'))}
            <Rise delay={150}>
              <CountUp to={data.commentsTotal} style={[st.big, { color: acc }]} />
            </Rise>
            {post(T2('hozzászólást írtál.', 'comments written.'), 500)}
            {small(mostLine(data.comments, T2('komment', 'comments')), 800)}
          </>
        );
      case 'persona': {
        const p = PERSONAS[persona];
        return (
          <>
            {pre(T2('Az OctoGit típusod', 'Your OctoType'))}
            <Rise delay={250} style={st.personaIcon}>
              <Ionicons name={p.icon} size={84} color={acc} />
            </Rise>
            <Rise delay={400}>
              <Text style={[st.personaName, { color: acc }]} adjustsFontSizeToFit numberOfLines={2}>
                {p.name()}
              </Text>
            </Rise>
            {post(p.desc(), 700)}
          </>
        );
      }
      case 'summary': {
        const p = PERSONAS[persona];
        return (
          <Rise style={st.cardWrap}>
            <GradientCard id="sumcard" from="#CDF564" to="#1DB954" style={st.card}>
              <Text style={st.cardBrand}>OCTOWRAPPED {year}</Text>
              <Text style={st.cardHead}>{T2('Top repók', 'Top repos')}</Text>
              {top5.slice(0, 3).map((x, i) => (
                <Pressable key={x.repo} onPress={() => open(x.repo)} style={st.cardRow}>
                  <Text style={st.cardRank}>{i + 1}</Text>
                  <Text style={st.cardRepo} numberOfLines={1}>
                    {x.repo}
                  </Text>
                  <Text style={st.cardN}>{x.n}</Text>
                </Pressable>
              ))}
              {top5.length === 0 && <Text style={st.cardEmpty}>–</Text>}
              <View style={st.cardStats}>
                {[
                  { n: data.viewsTotal, l: T2('Megnyitás', 'Opens') },
                  { n: data.issuesTotal, l: 'Issue' },
                  { n: data.prsTotal, l: 'PR' },
                  { n: data.commentsTotal, l: T2('Komment', 'Comments') },
                ].map((s) => (
                  <View key={s.l} style={st.cardStat}>
                    <Text style={st.cardStatN} adjustsFontSizeToFit numberOfLines={1}>
                      {spaced(s.n)}
                    </Text>
                    <Text style={st.cardStatL} numberOfLines={1}>
                      {s.l}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={st.cardPersona}>
                <Ionicons name={p.icon} size={26} color="#0b0b0b" />
                <Text style={st.cardPersonaText}>{p.name()}</Text>
              </View>
            </GradientCard>
            <View style={st.summaryBtns}>
              {pillBtn(T2('Megosztás', 'Share'), 'share-outline', share, true)}
              {pillBtn(T2('Bezár', 'Close'), 'close', onClose, false)}
            </View>
          </Rise>
        );
      }
      default:
        return (
          <>
            {pre(T2('Még nincs mit mutatni', 'Nothing to show yet'))}
            {post(
              T2(
                'Nyiss meg repókat, küldj issue-t vagy írj kommentet, és itt lesz az összefoglalód.',
                'Open repos, send issues or write comments and your recap will show up here.'
              ),
              250
            )}
          </>
        );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar translucent backgroundColor="transparent" barStyle={isLightColor(pal.from) ? 'dark-content' : 'light-content'} />
      <View
        style={st.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setBox((p) => (p && p.w === width && p.h === height ? p : { w: width, h: height }));
        }}
        {...pan.panHandlers}
      >
        <Backdrop key={`bd${idx}${year}`} pal={pal} w={W} h={H} />

        <View key={`sl${idx}${year}`} style={[st.body, { paddingTop: top + 64 }]} pointerEvents="box-none">
          {renderBody()}
        </View>

        <View style={[st.header, { paddingTop: top }]} pointerEvents="box-none">
          <View style={st.bars}>
            {slides.map((s, i) => (
              <View key={`${s.kind}${i}`} style={[st.barTrack, { backgroundColor: fg + '40' }]}>
                {i < idx && <View style={[st.barFill, { backgroundColor: fg, width: '100%' }]} />}
                {i === idx && (
                  <Animated.View
                    style={[st.barFill, { backgroundColor: fg, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
                  />
                )}
              </View>
            ))}
          </View>
          <View style={st.headRow} pointerEvents="box-none">
            <Text style={[st.headBrand, { color: fg }]}>OctoWrapped {year}</Text>
            <Pressable onPress={onClose} hitSlop={14} style={st.closeBtn}>
              <Ionicons name="close" size={26} color={fg} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  body: { ...StyleSheet.absoluteFillObject, paddingBottom: 56, paddingHorizontal: 26, justifyContent: 'center' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 14 },
  bars: { flexDirection: 'row', gap: 4 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 3, borderRadius: 2 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  headBrand: { fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  closeBtn: { padding: 2 },

  brand: { fontSize: 15, fontWeight: '900', letterSpacing: 4, marginBottom: 4 },
  year: { fontSize: 150, fontWeight: '900', letterSpacing: 0, lineHeight: 160 },
  pre: { fontSize: 26, fontWeight: '800', lineHeight: 32, marginBottom: 6 },
  big: { fontSize: 128, fontWeight: '900', letterSpacing: -5, lineHeight: 140, marginVertical: 4 },
  post: { fontSize: 28, fontWeight: '800', lineHeight: 34 },
  small: { fontSize: 16, fontWeight: '600', lineHeight: 22, marginTop: 14 },
  loadRow: { flexDirection: 'row', alignItems: 'center' },
  yearRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 },
  yearChip: { borderWidth: 2, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 7 },
  yearChipText: { fontSize: 15, fontWeight: '800' },

  repoOwner: { fontSize: 20, fontWeight: '700', opacity: 0.8, marginTop: 14 },
  repoName: { fontSize: 56, fontWeight: '900', letterSpacing: -2, lineHeight: 62 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 2, borderRadius: 30, paddingHorizontal: 20, paddingVertical: 12 },
  pillText: { fontSize: 15, fontWeight: '800' },

  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  rank: { fontSize: 44, fontWeight: '900', width: 52, letterSpacing: -2 },
  rowName: { fontSize: 22, fontWeight: '800' },
  rowOwner: { fontSize: 14, fontWeight: '600', opacity: 0.7, marginTop: 1 },
  rowN: { fontSize: 20, fontWeight: '800', marginLeft: 10 },

  personaIcon: { marginTop: 18, marginBottom: 8 },
  personaName: { fontSize: 64, fontWeight: '900', letterSpacing: -2, lineHeight: 70, marginBottom: 14 },

  cardWrap: { alignItems: 'stretch' },
  card: { borderRadius: 28, overflow: 'hidden', padding: 22 },
  cardBrand: { color: '#0b0b0b', fontSize: 13, fontWeight: '900', letterSpacing: 3, marginBottom: 14 },
  cardHead: { color: '#0b0b0b', fontSize: 14, fontWeight: '800', opacity: 0.7, marginBottom: 8 },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  cardRank: { color: '#0b0b0b', fontSize: 26, fontWeight: '900', width: 34 },
  cardRepo: { flex: 1, color: '#0b0b0b', fontSize: 17, fontWeight: '800' },
  cardN: { color: '#0b0b0b', fontSize: 15, fontWeight: '800', marginLeft: 8 },
  cardEmpty: { color: '#0b0b0b', fontSize: 20, fontWeight: '800' },
  cardStats: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 18, gap: 10 },
  cardStat: { flexBasis: '47%', flexGrow: 1, backgroundColor: 'rgba(0,0,0,0.14)', borderRadius: 20, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center' },
  cardStatN: { color: '#0b0b0b', fontSize: 36, fontWeight: '900', letterSpacing: -1, width: '100%', textAlign: 'center' },
  cardStatL: { color: '#0b0b0b', fontSize: 14, fontWeight: '800', opacity: 0.75, marginTop: 2, textAlign: 'center' },
  cardPersona: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  cardPersonaText: { color: '#0b0b0b', fontSize: 20, fontWeight: '900' },
  summaryBtns: { flexDirection: 'row', gap: 12, justifyContent: 'center', marginTop: 22 },
});