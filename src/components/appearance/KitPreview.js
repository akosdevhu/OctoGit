import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LiquidShine } from '../glass/LiquidShine';
import { THEMES } from '../../theme/themes';

// Előnézetek. Az app komponensei mindig az AKTÍV kitet rajzolják, ezért itt saját, egyszerű minták vannak,
// amik a még el nem mentett választásból (parts) dolgoznak. Szándékosan nem használnak Btn-t és themedStyles-t,
// hogy az aktív kit ne szóljon bele a kinézetükbe.

const kitOf = (id) => THEMES.find((t) => t.id === id) || THEMES[0];

// Az előnézet közös jellemzői a választásokból.
const lookOf = (parts) => {
  const c = kitOf(parts.colors).colors;
  const m3 = (p) => parts[p] === 'material3';
  const glass = (p) => parts[p] === 'liquidglass';
  const depth = (p) => parts[p] === 'original';
  const motion = parts.motion;
  return { c, m3, glass, depth, motion, look: kitOf(motion).look, weight: m3('text') ? '500' : '800' };
};

// Mozgás a választott kit jellegével: rugó vagy sima lassulás.
const move = (L, value, toValue) =>
  L.look.fluid
    ? Animated.spring(value, { toValue, speed: 14, bounciness: 11, useNativeDriver: true })
    : Animated.timing(value, { toValue, duration: 220, easing: L.motion === 'material3' ? Easing.bezier(0.2, 0, 0, 1) : Easing.linear, useNativeDriver: true });

// Animált érték, ami a kijelölt sorszámot követi.
function useFollow(L, index) {
  const v = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    move(L, v, index).start();
  }, [index, L.motion]); // eslint-disable-line react-hooks/exhaustive-deps
  return v;
}

// Megnyomható elem: a gombok kitje és a mozgás kitje szerint reagál (állapotréteg, összemenés vagy halványodás).
function Press({ L, r = 9, onPress, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  const [down, setDown] = useState(false);
  const layer = L.m3('btn');
  const shrink = !layer && L.look.press;
  const set = (v) => {
    setDown(v);
    if (shrink) move(L, scale, v ? 0.92 : 1).start();
  };
  return (
    <Pressable onPress={onPress} onPressIn={() => set(true)} onPressOut={() => set(false)} style={style}>
      <Animated.View style={{ transform: [{ scale }], opacity: down && !layer && !L.look.press ? 0.5 : 1 }}>
        {children}
        {down && layer && <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: r, backgroundColor: 'rgba(255,255,255,0.14)' }} />}
      </Animated.View>
    </Pressable>
  );
}

const SHADOW = { shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 4, shadowOffset: { width: 0, height: 3 }, elevation: 4 };
const GLASS_FILL = 'rgba(255,255,255,0.10)';

// Egy felület: kitöltés, kerekítés, üvegnél fényperem, mélységnél árnyék és felső fényvonal.
function Surface({ r, glass, depth, color, style, children }) {
  return (
    <View
      style={[
        { borderRadius: r, backgroundColor: glass ? GLASS_FILL : color },
        depth && SHADOW,
        depth && { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.22)' },
        style,
      ]}
    >
      {children}
      {glass && <LiquidShine r={r} />}
    </View>
  );
}

const Label = ({ L, size = 11, color, style, children }) => (
  <Text numberOfLines={1} style={[{ color: color || L.c.text, fontSize: size, fontWeight: L.weight }, style]}>{children}</Text>
);

const center = { alignItems: 'center', justifyContent: 'center' };
const row = { flexDirection: 'row', alignItems: 'center' };

function Button({ L, label = 'Gomb', onPress, style }) {
  const r = L.m3('btn') ? 14 : 9;
  return (
    <Press L={L} r={r} onPress={onPress} style={style}>
      <Surface r={r} glass={L.glass('btn')} depth={L.depth('btn')} color={L.c.btn} style={[{ height: 28, paddingHorizontal: 14 }, center]}>
        <Label L={L}>{label}</Label>
      </Surface>
    </Press>
  );
}

function ChipRow({ L }) {
  const m3 = L.m3('chip');
  const capsule = !m3 && L.glass('btn');
  const [sel, setSel] = useState(0);
  const items = ['Mind', 'Saját', 'Figyelt'].map((t, i) => {
    const on = i === sel;
    return (
      <Pressable
        key={t}
        onPress={() => setSel(i)}
        style={[
          row,
          { height: 22, paddingHorizontal: 8, gap: 3, borderRadius: m3 ? 6 : capsule ? 11 : 8 },
          m3 ? { borderWidth: 1, borderColor: on ? L.c.btn : L.c.mdBorder, backgroundColor: on ? L.c.btn : 'transparent' } : { backgroundColor: capsule ? `rgba(255,255,255,${on ? 0.26 : 0.09})` : on ? L.c.btnHi : L.c.gray },
        ]}
      >
        {m3 && on && <Ionicons name="checkmark" size={11} color={L.c.text} />}
        <Label L={L} size={10} color={on ? L.c.text : L.c.soft}>{t}</Label>
      </Pressable>
    );
  });
  if (!capsule) return <View style={[row, { gap: 5 }]}>{items}</View>;
  return (
    <Surface r={15} glass color={L.c.gray} style={[row, { gap: 4, padding: 4, alignSelf: 'center' }]}>
      {items}
    </Surface>
  );
}

// Csúszó kijelölő: n egyforma hely közül az index-edik alá mozog.
function Thumb({ L, index, n, width, children }) {
  const v = useFollow(L, index);
  const w = width / n;
  if (!width) return null;
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }] }}>
      {children}
    </Animated.View>
  );
}

function Segment({ L }) {
  const m3 = L.m3('seg');
  const glass = L.glass('seg');
  const [sel, setSel] = useState(0);
  const [width, setWidth] = useState(0);
  return (
    <Surface r={13} glass={glass} color={m3 ? 'transparent' : L.c.gray} style={[{ height: 26, padding: 2, width: '100%' }, m3 && { borderWidth: 1, borderColor: L.c.mdBorder }]}>
      <View style={[row, { flex: 1 }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Thumb L={L} index={sel} n={2} width={width}>
          <Surface r={11} glass={glass} depth={L.depth('seg')} color={m3 ? L.c.btn : L.c.btnHi} style={{ flex: 1 }} />
        </Thumb>
        {['Repók', 'Emberek'].map((t, i) => (
          <Pressable key={t} onPress={() => setSel(i)} style={[{ flex: 1, height: '100%', zIndex: 5, elevation: 5 }, center]}>
            <Label L={L} size={10} color={i === sel ? L.c.text : L.c.soft}>{t}</Label>
          </Pressable>
        ))}
      </View>
    </Surface>
  );
}

function Toggle({ L, initial = true }) {
  const [on, setOn] = useState(initial);
  const x = useFollow(L, on ? 1 : 0);
  return (
    <Pressable hitSlop={8} onPress={() => setOn(!on)} style={{ width: 42, height: 24, borderRadius: 8, padding: 3, backgroundColor: on ? L.c.accent : L.c.gray }}>
      <Animated.View style={{ width: 18, height: 18, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 18] }) }] }}>
        <Surface r={6} depth={L.depth('switch')} color={L.c.thumb} style={[{ width: 18, height: 18 }, center]}>
          <Ionicons name={on ? 'checkmark' : 'close'} size={12} color={on ? L.c.accent : L.c.muted} />
          {L.glass('switch') && <LiquidShine r={6} />}
        </Surface>
      </Animated.View>
    </Pressable>
  );
}

function Search({ L, live }) {
  const [text, setText] = useState('');
  const m3 = L.m3('search');
  const glass = L.glass('search');
  const h = m3 ? 32 : 26;
  return (
    <Surface r={m3 ? h / 2 : 9} glass={glass} color={m3 ? L.c.gray : L.c.card} style={[row, { height: h, paddingHorizontal: 10, gap: 6, width: '100%' }, !m3 && !glass && { borderWidth: 1, borderColor: L.c.grayHi }]}>
      <Ionicons name="search-outline" size={13} color={L.c.muted} />
      {live ? (
        <TextInput value={text} onChangeText={setText} placeholder="Keresés" placeholderTextColor={L.c.dim} style={{ flex: 1, padding: 0, fontSize: 11, color: L.c.text }} />
      ) : (
        <Label L={L} size={10} color={L.c.dim}>Keresés</Label>
      )}
    </Surface>
  );
}

function Head({ L }) {
  const glass = L.glass('head');
  if (glass) {
    return (
      <View style={[row, { gap: 6, height: 28, width: '100%' }]}>
        <Press L={L} r={14}>
          <Surface r={14} glass style={[{ width: 28, height: 28 }, center]}>
            <Ionicons name="chevron-back" size={14} color={L.c.text} />
          </Surface>
        </Press>
        <Surface r={14} glass style={[{ height: 28, paddingHorizontal: 12 }, center]}>
          <Label L={L} size={12}>Repók</Label>
        </Surface>
      </View>
    );
  }
  return (
    <Surface r={4} depth={L.depth('head')} color={L.c.card} style={[row, { height: 28, paddingHorizontal: 8, gap: 8, width: '100%' }]}>
      <Press L={L} r={10}>
        <Ionicons name="chevron-back" size={18} color={L.c.text} />
      </Press>
      <Label L={L} size={12}>Repók</Label>
    </Surface>
  );
}

const NAV_ICONS = ['home', 'book-outline', 'compass-outline', 'person-outline'];

function Nav({ L }) {
  const m3 = L.m3('nav');
  const [sel, setSel] = useState(0);
  const [width, setWidth] = useState(0);
  return (
    <Surface r={m3 ? 4 : 18} glass={L.glass('nav')} depth={L.depth('nav')} color={L.c.card} style={[{ height: m3 ? 36 : 34, width: m3 ? '100%' : '86%', alignSelf: 'center', paddingHorizontal: 4 }]}>
      <View style={[row, { flex: 1 }]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Thumb L={L} index={sel} n={NAV_ICONS.length} width={width}>
          <View style={[{ flex: 1 }, center]}>
            <View style={{ height: m3 ? 20 : 26, width: m3 ? 34 : '100%', borderRadius: 13, backgroundColor: L.glass('nav') ? 'rgba(255,255,255,0.18)' : m3 ? L.c.btn : L.c.btnHi }} />
          </View>
        </Thumb>
        {NAV_ICONS.map((n, i) => (
          <Pressable key={n} onPress={() => setSel(i)} style={[{ flex: 1, height: '100%', zIndex: 5, elevation: 5 }, center]}>
            <Ionicons name={n} size={14} color={i === sel ? L.c.text : L.c.muted} />
          </Pressable>
        ))}
      </View>
    </Surface>
  );
}

function Card({ L }) {
  const m3 = L.m3('card');
  return (
    <Press L={L} r={m3 ? 9 : 13} style={{ width: '100%' }}>
    <Surface r={m3 ? 9 : 13} glass={L.glass('card')} depth={L.depth('card')} color={L.c.card} style={[{ padding: 8, width: '100%' }, !m3 && !L.glass('card') && { borderWidth: 1, borderColor: L.c.gray }]}>
      <Label L={L} size={11}>octocat/hello-world</Label>
      <Label L={L} size={9} color={L.c.muted} style={{ marginTop: 2 }}>Az első repóm</Label>
    </Surface>
    </Press>
  );
}

function Sheet({ L }) {
  const r = L.m3('sheet') ? 20 : 16;
  return (
    <Surface r={r} glass={L.glass('sheet')} depth={L.depth('sheet')} color={L.c.card} style={{ width: '100%', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}>
      <View style={{ width: 28, height: 3, borderRadius: 2, backgroundColor: L.c.muted, alignSelf: 'center', marginBottom: 5 }} />
      <Label L={L} size={12}>Szűrők</Label>
    </Surface>
  );
}

function Dialog({ L, onClose }) {
  const m3 = L.m3('dialog');
  const glass = L.glass('dialog');
  return (
    <Surface r={m3 ? 18 : 14} glass={glass} color={L.c.card} style={[{ padding: 9, width: '90%', alignSelf: 'center' }, !m3 && !glass && { borderWidth: 1, borderColor: L.c.grayHi }]}>
      <Label L={L} size={11}>Törlöd?</Label>
      <View style={[row, { justifyContent: 'flex-end', gap: 16, marginTop: 8 }]}>
        <Pressable hitSlop={8} onPress={onClose}>
          <Label L={L} size={11} color={L.c.muted}>Mégse</Label>
        </Pressable>
        <Pressable hitSlop={8} onPress={onClose}>
          <Label L={L} size={11} color={L.c.red}>Törlés</Label>
        </Pressable>
      </View>
    </Surface>
  );
}

// Mozgás minta: ide-oda csúszó gomb, a választott kit jellegével (rugó / lassulás, összemenés / halványodás).
function Motion({ L, kit }) {
  const look = kitOf(kit).look;
  const x = useRef(new Animated.Value(0)).current;
  const tap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let to = 0;
    const id = setInterval(() => {
      to = to ? 0 : 1;
      Animated.sequence([
        Animated.timing(tap, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.timing(tap, { toValue: 0, duration: 110, useNativeDriver: true }),
      ]).start();
      (look.fluid
        ? Animated.spring(x, { toValue: to, speed: 10, bounciness: 14, useNativeDriver: true })
        : Animated.timing(x, { toValue: to, duration: 300, easing: kit === 'material3' ? Easing.bezier(0.2, 0, 0, 1) : Easing.linear, useNativeDriver: true })
      ).start();
    }, 1400);
    return () => {
      clearInterval(id);
      x.stopAnimation();
      tap.stopAnimation();
    };
  }, [kit, look, x, tap]);
  const shrink = tap.interpolate({ inputRange: [0, 1], outputRange: [1, look.press ? 0.7 : 1] });
  const fade = tap.interpolate({ inputRange: [0, 1], outputRange: [1, look.press ? 1 : 0.4] });
  return (
    <View style={{ width: 96, height: 28, borderRadius: 14, backgroundColor: L.c.gray, padding: 3 }}>
      <Animated.View style={{ width: 34, height: 22, borderRadius: 11, backgroundColor: L.c.accent, opacity: fade, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 56] }) }, { scale: shrink }] }} />
    </View>
  );
}

// Egyetlen elem mintája egy adott kittel. A többi elem (pl. a színek) a jelenlegi választást követi.
export function PartSample({ part, kit, parts }) {
  const L = lookOf({ ...parts, [part]: kit });
  let body = null;
  if (part === 'colors') {
    body = (
      <View style={[row, { gap: 5 }]}>
        {[L.c.card, L.c.gray, L.c.btnHi, L.c.accent, L.c.text].map((col, i) => (
          <View key={i} style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: col, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' }} />
        ))}
      </View>
    );
  } else if (part === 'text') {
    body = <Label L={L} size={20}>Aa Repók</Label>;
  } else if (part === 'motion') body = <Motion L={L} kit={kit} />;
  else if (part === 'btn') body = <Button L={L} />;
  else if (part === 'chip') body = <ChipRow L={L} />;
  else if (part === 'seg') body = <Segment L={L} />;
  else if (part === 'switch') {
    body = (
      <View style={[row, { gap: 10 }]}>
        <Toggle L={L} initial={false} />
        <Toggle L={L} />
      </View>
    );
  } else if (part === 'search') body = <Search L={L} />;
  else if (part === 'head') body = <Head L={L} />;
  else if (part === 'nav') body = <Nav L={L} />;
  else if (part === 'card') body = <Card L={L} />;
  else if (part === 'sheet') body = <Sheet L={L} />;
  else if (part === 'dialog') body = <Dialog L={L} />;
  return (
    <View pointerEvents="none" style={[{ height: 68, borderRadius: 10, paddingHorizontal: 8, overflow: 'hidden', backgroundColor: L.c.bg }, center]}>
      {body}
    </View>
  );
}

// Felugró réteg az előnézetben: beúszik a kit mozgásával, a sötét részre koppintva bezárul.
function Overlay({ L, kind, onClose }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    move(L, t, 1).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sheet = kind === 'sheet';
  const r = L.m3('sheet') ? 20 : 16;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 20, elevation: 20, justifyContent: sheet ? 'flex-end' : 'center' }}>
      <Pressable onPress={onClose} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' }} />
      <Animated.View style={{ transform: [sheet ? { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [130, 0] }) } : { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        {sheet ? (
          <View style={{ backgroundColor: L.c.bg, borderTopLeftRadius: r, borderTopRightRadius: r }}>
            <Sheet L={L} />
            <View style={{ padding: 8, gap: 6, backgroundColor: L.glass('sheet') ? GLASS_FILL : L.c.card }}>
              <ChipRow L={L} />
              <Button L={L} label="Kész" onPress={onClose} />
            </View>
          </View>
        ) : (
          <View style={{ backgroundColor: L.c.bg, width: '82%', alignSelf: 'center', borderRadius: L.m3('dialog') ? 18 : 14 }}>
            <Dialog L={L} onClose={onClose} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

// Kicsi, kipróbálható előnézet: mindig az éppen nyitott csoport elemeit mutatja.
export function GroupPreview({ parts, group, overlay, onOverlay }) {
  const L = lookOf(parts);
  const controls = (
    <View style={[row, { justifyContent: 'space-between' }]}>
      <Toggle L={L} />
      <Button L={L} label="Csillagozás" />
    </View>
  );
  return (
    <View style={{ height: 168, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: L.c.bg, overflow: 'hidden' }}>
      <View style={{ flex: 1, padding: 8, gap: 6, justifyContent: group === 'nav' ? 'space-between' : 'center' }}>
        {group === 'base' && (
          <>
            <Card L={L} />
            <ChipRow L={L} />
            {controls}
          </>
        )}
        {group === 'controls' && (
          <>
            <Segment L={L} />
            <Search L={L} live />
            <ChipRow L={L} />
            {controls}
          </>
        )}
        {group === 'nav' && (
          <>
            <Head L={L} />
            <Card L={L} />
            <Nav L={L} />
          </>
        )}
        {group === 'surfaces' && (
          <>
            <Card L={L} />
            <View style={[row, { justifyContent: 'center', gap: 10 }]}>
              <Button L={L} label="Lap megnyitása" onPress={() => onOverlay('sheet')} />
              <Button L={L} label="Ablak" onPress={() => onOverlay('dialog')} />
            </View>
          </>
        )}
      </View>
      {!!overlay && <Overlay key={overlay} L={L} kind={overlay} onClose={() => onOverlay(null)} />}
    </View>
  );
}
