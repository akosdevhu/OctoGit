import React, { useState, useRef, useMemo, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, Animated, Image, Easing } from 'react-native';
import { AppModal as Modal } from '../components/glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { OCTO_SPRITE } from '../assets';
import { Btn } from '../components/ui/Btn';
import {
  OctoBackdrop,
  OctoFish,
  OctoFog,
  OctoGroundTile,
  OctoHill,
  OctoKelp,
  OctoPipePart,
  octoStyles,
} from './OctoParts';
import { fetchOctoBoard, loadOctoBest, OCTO_BEST, submitOctoScore } from './octoApi';
import { octoBuzz } from './octoBuzz';
import {
  OCTO_FG_TILE,
  OCTO_HILL_TILE,
  OCTO_TILE,
  octoClamp,
  octoDims,
  octoFlap,
  octoNewGame,
  stepOcto,
} from './octoEngine';
import { T2, useLang } from '../i18n/index';
import { useMe } from '../screens/thread/shared';
import { sharedStyles } from '../styles/shared';
import { TOP_INSET, useInsets } from '../theme/insets';
import { C } from '../theme/colors';
import { alpha } from '../theme/theme';

function octoMedal(n) {
  if (n >= 40) return '#e5f2ff';
  if (n >= 30) return C.yellow;
  if (n >= 20) return '#d3dbe0';
  if (n >= 10) return '#d98c4a';
  return null;
}

export function OctoGame({ visible, onClose, token }) {
  useLang();
  const insets = useInsets();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [, setTick] = useState(0);
  const g = useRef(null);
  const dm = useRef(null);
  const flash = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const panelAnim = useRef(new Animated.Value(0)).current;
  const hintAnim = useRef(new Animated.Value(1)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const me = useMe();
  const nameRef = useRef('');
  nameRef.current = me || T2('Te', 'You');
  const tokenRef = useRef(null);
  tokenRef.current = token || null;
  const [board, setBoard] = useState(false);
  const [rows, setRows] = useState([]);
  const [boardOnline, setBoardOnline] = useState(null); // null = tölt, true = online, false = nem elérhető

  const fx = useMemo(
    () => ({
      onScore: () => {
        octoBuzz('score');
        pop.setValue(1);
        Animated.sequence([
          Animated.timing(pop, { toValue: 1.3, duration: 70, useNativeDriver: true }),
          Animated.timing(pop, { toValue: 1, duration: 140, useNativeDriver: true }),
        ]).start();
      },
      onDie: (ground, score) => {
        octoBuzz(ground ? 'ground' : 'hit');
        if (score > 0) {
          submitOctoScore(tokenRef.current, score);
        }
        shake.setValue(0);
        Animated.sequence(
          [16, -14, 11, -9, 6, -4, 2, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 38, useNativeDriver: true }))
        ).start();
        flash.setValue(0.85);
        Animated.timing(flash, { toValue: 0, duration: 320, useNativeDriver: true }).start();
      },
      onPanel: (isNew) => {
        if (isNew) octoBuzz('best');
        panelAnim.setValue(0);
        Animated.timing(panelAnim, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.back(1.4)),
          useNativeDriver: true,
        }).start();
      },
    }),
    [flash, pop, panelAnim, shake]
  );

  useEffect(() => {
    if (!visible) return undefined;
    loadOctoBest().then(() => setTick((n) => (n + 1) % 1000000));
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(hintAnim, { toValue: 0.35, duration: 700, useNativeDriver: true }),
        Animated.timing(hintAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, hintAnim]);

  useEffect(() => {
    if (!visible || !size.w || !size.h) return undefined;
    const d = octoDims(size.w, size.h);
    dm.current = d;
    g.current = octoNewGame(d, null);
    flash.setValue(0);
    panelAnim.setValue(0);
    pop.setValue(1);
    let raf = 0;
    let last = 0;
    let alive = true;
    const loop = (now) => {
      if (!alive) return;
      const dt = last ? Math.min((now - last) / 1000, 0.034) : 0.016;
      last = now;
      stepOcto(g.current, dm.current, dt, fx);
      setTick((n) => (n + 1) % 1000000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [visible, size.w, size.h, fx, flash, panelAnim, pop]);

  const onTap = () => {
    const s = g.current;
    const d = dm.current;
    if (!s || !d) return;
    if (s.phase === 'ready') s.phase = 'play';
    if (s.phase === 'play') {
      octoFlap(s, d);
      octoBuzz('flap');
    }
  };
  const again = () => {
    if (!dm.current) return;
    g.current = octoNewGame(dm.current, g.current);
    panelAnim.setValue(0);
    flash.setValue(0);
  };
  const openBoard = () => {
    setBoardOnline(null);
    fetchOctoBoard().then((online) => {
      if (online) {
        setRows(online);
        setBoardOnline(true);
      } else {
        setBoardOnline(false);
      }
    });
    setBoard(true);
  };

  if (!visible) return null;

  const s = g.current;
  const d = dm.current;
  const ready = !!(s && d && size.w && size.h);
  const topPad = Math.max(TOP_INSET, insets ? insets.top : 0) + 8;

  let scene = null;
  let hud = null;
  if (ready) {
    const { W, H, PH, GH, u } = d;
    const tY = octoClamp(s.y / PH, 0, 1);
    const par = (k) => ({ transform: [{ translateY: (1 - tY) * k * u }] });
    const hillCount = Math.ceil(W / OCTO_HILL_TILE) + 2;
    const hillLayer = (pos, maxH, color, off) => {
      const n = Math.floor(pos / OCTO_HILL_TILE);
      const out = [];
      for (let k = 0; k < hillCount; k++) {
        const idx = n + k;
        out.push(
          <View key={idx} style={{ position: 'absolute', left: 0, top: PH - maxH, transform: [{ translateX: idx * OCTO_HILL_TILE - pos }] }}>
            <OctoHill idx={idx + off} maxH={maxH} color={color} />
          </View>
        );
      }
      return out;
    };
    const hillsF = hillLayer(s.hillF, 190, 'rgba(150,215,245,0.30)', 5000);
    const hillsA = hillLayer(s.hillA, 130, 'rgba(14,92,160,0.42)', 0);
    const hillsB = hillLayer(s.hillB, 86, 'rgba(4,48,108,0.55)', 1000);

    const kelpN = Math.floor(s.kelpX / OCTO_HILL_TILE);
    const kelp = [];
    for (let k = 0; k < hillCount; k++) {
      const idx = kelpN + k;
      kelp.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: PH - 170, transform: [{ translateX: idx * OCTO_HILL_TILE - s.kelpX }] }}>
          <OctoKelp idx={idx + 3000} w={OCTO_HILL_TILE} h={170} color="rgba(10,96,104,0.5)" sw={9} count={3} />
        </View>
      );
    }
    const fgN = Math.floor(s.fgX / OCTO_FG_TILE);
    const fgCount = Math.ceil(W / OCTO_FG_TILE) + 2;
    const fg = [];
    for (let k = 0; k < fgCount; k++) {
      const idx = fgN + k;
      fg.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: H - 104, transform: [{ translateX: idx * OCTO_FG_TILE - s.fgX }] }}>
          <OctoKelp idx={idx + 7000} w={OCTO_FG_TILE} h={104} color="rgba(3,38,46,0.93)" sw={16} count={idx % 2 === 0 ? 2 : 1} />
        </View>
      );
    }

    const fishEls = s.fish.map((f, i) => (
      <View
        key={i}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          opacity: f.o,
          transform: [{ translateX: f.x }, { translateY: f.y }, { scaleX: -f.dir }],
        }}
      >
        <OctoFish w={f.w} color={f.c} />
      </View>
    ));

    const tileN = Math.floor(s.groundX / OCTO_TILE);
    const tileCount = Math.ceil(W / OCTO_TILE) + 2;
    const tiles = [];
    for (let k = 0; k < tileCount; k++) {
      const idx = tileN + k;
      tiles.push(
        <View key={idx} style={{ position: 'absolute', left: 0, top: PH - 46, transform: [{ translateX: idx * OCTO_TILE - s.groundX }] }}>
          <OctoGroundTile idx={idx} gh={GH} />
        </View>
      );
    }

    const inset = (d.pipeW - d.bodyW) / 2;
    const pipes = s.pipes.map((p) => {
      const gapBot = p.top + d.gap;
      return (
        <View
          key={p.id}
          style={{ position: 'absolute', left: 0, top: 0, width: d.pipeW, height: PH, transform: [{ translateX: p.x }] }}
        >
          <OctoPipePart left={inset} top={-3} w={d.bodyW} h={p.top - d.capH + 3} cap={false} shade="bottom" />
          <OctoPipePart left={0} top={p.top - d.capH} w={d.pipeW} h={d.capH} cap />
          <OctoPipePart left={0} top={gapBot} w={d.pipeW} h={d.capH} cap />
          <OctoPipePart left={inset} top={gapBot + d.capH} w={d.bodyW} h={PH - gapBot - d.capH + 14} cap={false} shade="top" />
        </View>
      );
    });

    const amb = s.bubbles.map((b, i) => (
      <View
        key={i}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: b.r * 2,
          height: b.r * 2,
          borderRadius: b.r,
          borderWidth: 1.5,
          borderColor: 'rgba(255,255,255,0.75)',
          backgroundColor: 'rgba(255,255,255,0.14)',
          opacity: b.o,
          transform: [{ translateX: b.x + Math.sin(b.ph) * b.amp - b.r }, { translateY: b.y - b.r }],
        }}
      >
        {b.r >= 6 * u && (
          <View
            style={{
              position: 'absolute',
              left: b.r * 0.35,
              top: b.r * 0.3,
              width: b.r * 0.4,
              height: b.r * 0.4,
              borderRadius: b.r * 0.2,
              backgroundColor: 'rgba(255,255,255,0.85)',
            }}
          />
        )}
      </View>
    ));
    const bur = s.burst.map((b, i) => (
      <View
        key={`f${i}`}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: b.r * 2,
          height: b.r * 2,
          borderRadius: b.r,
          borderWidth: 1.5,
          borderColor: 'rgba(255,255,255,0.9)',
          backgroundColor: 'rgba(255,255,255,0.2)',
          opacity: octoClamp(b.life / b.max, 0, 1),
          transform: [{ translateX: b.x - b.r }, { translateY: b.y - b.r }],
        }}
      />
    ));

    scene = (
      <View style={octoStyles.fill} pointerEvents="none">
        <Animated.View
          style={[
            octoStyles.fill,
            { transform: [{ translateX: shake }, { translateY: shake.interpolate({ inputRange: [-20, 20], outputRange: [-9, 9] }) }] },
          ]}
        >
          <OctoBackdrop w={W} h={H} />
          <View style={[octoStyles.fill, par(6)]}>{hillsF}</View>
          {fishEls}
          <OctoFog w={W} ph={PH} />
          <View style={[octoStyles.fill, par(14)]}>{hillsA}</View>
          <View style={[octoStyles.fill, par(24)]}>{kelp}</View>
          <View style={[octoStyles.fill, par(36)]}>{hillsB}</View>
          {amb}
          {pipes}
          <View style={{ position: 'absolute', left: 0, top: PH, width: W, height: GH, backgroundColor: '#d8b673' }} />
          <View style={{ position: 'absolute', left: 0, top: PH + GH * 0.5, width: W, height: GH * 0.5 + 2, backgroundColor: 'rgba(96,62,18,0.26)' }} />
          <View style={{ position: 'absolute', left: 0, top: PH, width: W, height: 5, backgroundColor: '#efd596' }} />
          <View style={{ position: 'absolute', left: 0, top: PH + 5, width: W, height: 3, backgroundColor: 'rgba(120,84,30,0.45)' }} />
          {tiles}
          {bur}
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: d.size,
              height: d.lh,
              transform: [{ translateX: d.ox - d.size / 2 }, { translateY: s.y - d.lh / 2 }, { rotate: `${s.rot}deg` }],
            }}
          >
            <Image source={OCTO_SPRITE} style={{ width: d.size, height: d.lh }} resizeMode="contain" />
          </View>
          {fg}
        </Animated.View>
        <Animated.View style={[octoStyles.fill, { backgroundColor: '#fff', opacity: flash }]} />
      </View>
    );

    const medal = octoMedal(s.score);
    hud = (
      <>
        <Animated.View
          pointerEvents="none"
          style={[octoStyles.center, { top: topPad - 4, transform: [{ scale: pop }] }]}
        >
          <Text style={octoStyles.score}>{s.score}</Text>
        </Animated.View>
        {s.phase === 'ready' && (
          <>
            <View pointerEvents="none" style={[octoStyles.center, { top: PH * 0.24 }]}>
              <Text style={octoStyles.title}>Flappy Octo</Text>
              <Text style={octoStyles.subtitle}>DEEP DIVE</Text>
            </View>
            <View pointerEvents="none" style={[octoStyles.center, { top: PH * 0.45 + d.size + 26 }]}>
              <Animated.Text style={[octoStyles.hint, { opacity: hintAnim }]}>
                {T2('Koppints a kezdéshez', 'Tap to start')}
              </Animated.Text>
              {OCTO_BEST > 0 && (
                <Text style={octoStyles.bestTxt}>{T2('Legjobb', 'Best')}: {OCTO_BEST}</Text>
              )}
            </View>
          </>
        )}
        {s.panel && (
          <Animated.View
            pointerEvents="box-none"
            style={[
              octoStyles.fill,
              {
                alignItems: 'center',
                justifyContent: 'center',
                opacity: panelAnim,
                transform: [{ scale: panelAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
              },
            ]}
          >
            <View style={octoStyles.card}>
              <Text style={octoStyles.cardTitle}>{T2('Vége a játéknak', 'Game over')}</Text>
              <View style={octoStyles.statRow}>
                <View style={octoStyles.statBox}>
                  <Text style={octoStyles.statLabel}>{T2('Pont', 'Score')}</Text>
                  <Text style={octoStyles.statVal}>{s.score}</Text>
                </View>
                <View style={octoStyles.statBox}>
                  <Text style={octoStyles.statLabel}>{T2('Legjobb', 'Best')}</Text>
                  <Text style={octoStyles.statVal}>{Math.max(OCTO_BEST, s.score)}</Text>
                </View>
              </View>
              {s.isNew && (
                <View style={octoStyles.badge}>
                  <Text style={octoStyles.badgeTxt}>{T2('ÚJ REKORD!', 'NEW BEST!')}</Text>
                </View>
              )}
              {!!medal && (
                <View style={{ marginTop: 10 }}>
                  <Ionicons name="medal" size={40} color={medal} />
                </View>
              )}
              <View style={octoStyles.btnRow}>
                <Btn style={octoStyles.btnMain} onPress={again} activeOpacity={0.85}>
                  <Text style={octoStyles.btnMainTxt}>{T2('Újra', 'Play again')}</Text>
                </Btn>
                <Btn style={octoStyles.btnSide} onPress={onClose} activeOpacity={0.85}>
                  <Text style={octoStyles.btnSideTxt}>{T2('Bezárás', 'Close')}</Text>
                </Btn>
              </View>
              <Btn
                style={[octoStyles.btnSide, { flex: 0, alignSelf: 'stretch', marginTop: 10, flexDirection: 'row', gap: 8 }]}
                onPress={openBoard}
                activeOpacity={0.85}
              >
                <Ionicons name="trophy" size={18} color={C.yellow} />
                <Text style={octoStyles.btnSideTxt}>{T2('Ranglista', 'Leaderboard')}</Text>
              </Btn>
            </View>
          </Animated.View>
        )}
      </>
    );
  }

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View
        style={octoStyles.root}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
        }}
      >
        {scene}
        <Pressable style={octoStyles.fill} onPressIn={onTap} />
        {hud}
        {board && (
          <Pressable
            style={[octoStyles.fill, { backgroundColor: 'rgba(2,20,50,0.66)', alignItems: 'center', justifyContent: 'center' }]}
            onPress={() => setBoard(false)}
          >
            <Pressable style={[octoStyles.card, { width: 320, paddingHorizontal: 12 }]} onPress={() => {}}>
              <Ionicons name="trophy" size={34} color={C.yellow} />
              <Text style={[octoStyles.cardTitle, { marginBottom: 2, marginTop: 4 }]}>{T2('Ranglista', 'Leaderboard')}</Text>
              <Text style={[octoStyles.boardDate, { marginBottom: 10 }]}>
                {`Flappy Octo: Deep Dive · ${boardOnline === true ? T2('Online', 'Online') : boardOnline === false ? T2('Nem elérhető', 'Unavailable') : T2('Betöltés…', 'Loading…')}`}
              </Text>
              <ScrollView style={{ alignSelf: 'stretch', maxHeight: Math.max(120, size.h * 0.46) }} showsVerticalScrollIndicator={false}>
                {rows.length === 0 && (
                  <Text style={[octoStyles.boardDate, { textAlign: 'center', paddingVertical: 24, fontSize: 14 }]}>
                    {boardOnline === false
                      ? T2('A ranglista most nem érhető el.', 'The leaderboard is unavailable right now.')
                      : boardOnline === null
                      ? ''
                      : T2('Még nincs eredmény. Játssz egyet!', 'No scores yet. Play a round!')}
                  </Text>
                )}
                {rows.map((r, i) => {
                  const col = i === 0 ? C.yellow : i === 1 ? '#d3dbe0' : i === 2 ? '#d98c4a' : 'rgba(255,255,255,0.14)';
                  const dt = new Date(r.ts);
                  const mine = r.name === nameRef.current;
                  return (
                    <View key={r.id} style={[octoStyles.boardRow, mine && { backgroundColor: alpha(C.green, 0.2) }]}>
                      <View style={[octoStyles.rank, { backgroundColor: col }]}>
                        <Text style={[octoStyles.rankTxt, { color: i < 3 ? '#2a1d00' : '#fff' }]}>{i + 1}</Text>
                      </View>
                      <Text style={octoStyles.boardName} numberOfLines={1}>{r.name}</Text>
                      <Text style={octoStyles.boardDate}>{`${dt.getMonth() + 1}.${dt.getDate()}.`}</Text>
                      <Text style={octoStyles.boardScore}>{r.score}</Text>
                    </View>
                  );
                })}
              </ScrollView>
              <Btn style={[octoStyles.btnSide, { flex: 0, alignSelf: 'stretch', marginTop: 14 }]} onPress={() => setBoard(false)} activeOpacity={0.85}>
                <Text style={octoStyles.btnSideTxt}>{T2('Bezárás', 'Close')}</Text>
              </Btn>
            </Pressable>
          </Pressable>
        )}
        {!board && (
          <View style={{ position: 'absolute', left: 14, top: topPad }}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose} activeOpacity={0.8}>
              <Ionicons name="close" size={22} color="#fff" />
            </Btn>
          </View>
        )}
        {!board && ready && s.phase === 'ready' && (
          <View style={{ position: 'absolute', right: 14, top: topPad }}>
            <Btn style={sharedStyles.roundBtn} onPress={openBoard} activeOpacity={0.8}>
              <Ionicons name="trophy" size={20} color={C.yellow} />
            </Btn>
          </View>
        )}
      </View>
    </Modal>
  );
}
