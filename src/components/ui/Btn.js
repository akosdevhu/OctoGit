import React, { useRef, useEffect, useState } from 'react';
import { StyleSheet, Pressable, Animated, View } from 'react-native';
import { borderInset, GlassSheen } from '../glass/GlassSheen';
import { LiquidShine, outsetOf, PANEL_GLASS, GlassSourceContext } from '../glass/LiquidShine';
import { useGlassStage } from '../glass/GlassLayer';
import { CARD_LOOK, DIM } from '../glass/cardLook';
import { useWallpaper } from '../../storage/wallpaper';
import { GlassLib } from '../../lib/optional';
import { useGlassOff, AMOLED, AMOLED_ON } from '../../storage/glassOff';
import { C } from '../../theme/colors';
import { PaperLib } from '../../lib/optional';
import { alpha, isM3, LookContext, partKit, SH, useDepth } from '../../theme/theme';
import { FLAT_SHADOW, moveTo } from '../../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const PRESS_SCALE = 0.95;

const PRESS_DELAY = 110;

// Material 3: a gombok "full" alakúak (teljesen lekerekítettek, a magasság felét veszik fel).
const M3_FULL = 999;

// Material 3: nyomáskor nincs méretezés, hanem "state layer" (áttetsző réteg) jelenik meg a gomb alakján.
const STATE_PRESSED = 0.1;

// Material 3: egérrel (web, tablet) a gomb fölé érve ugyanilyen áttetsző réteg jelenik meg, kisebb erősséggel.
const STATE_HOVER = 0.08;

// Szín -> { r, g, b, a } (hex, rgb(), rgba()); ismeretlen vagy átlátszó érték esetén null.
const parseColor = (c) => {
  if (typeof c !== 'string') return null;
  const t = c.trim().toLowerCase();
  if (t === 'transparent') return null;
  if (t[0] === '#') {
    let h = t.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = parseInt(h.slice(0, 6), 16);
    if (Number.isNaN(n)) return null;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  const m = t.match(/^rgba?\(([^)]+)\)$/);
  if (!m) return null;
  const v = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
  if (v.length < 3 || v.slice(0, 3).some(Number.isNaN)) return null;
  return { r: v[0], g: v[1], b: v[2], a: v.length > 3 && !Number.isNaN(v[3]) ? v[3] : 1 };
};

// A réteg színe a gomb saját háttérszínéből jön: világos háttérre sötét, sötétre világos réteg
// (ez az M3 "on-color" logikája). Átlátszó / hiányzó háttérnél a felület szövegszíne marad.
const layerBase = (bg) => {
  const p = parseColor(bg);
  if (!p || p.a < 0.5) return C.text;
  const lin = (x) => {
    const v = x / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin(p.r) + 0.7152 * lin(p.g) + 0.0722 * lin(p.b);
  return lum > 0.4 ? '#000000' : '#ffffff';
};

const isDark = (p) => !!p && Math.max(p.r, p.g, p.b) < 96;

const layerColor = (bg, a) => alpha(layerBase(bg), a);

// A réteg pontosan a gomb sarkait követi (a gomb saját stílusából másolva).
const RADIUS_KEYS = [
  'borderRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderTopStartRadius',
  'borderTopEndRadius',
  'borderBottomStartRadius',
  'borderBottomEndRadius',
];
const radiusOf = (flat) => {
  const out = {};
  RADIUS_KEYS.forEach((k) => {
    if (flat[k] !== undefined) out[k] = flat[k];
  });
  return out;
};

// A gomb legnagyobb sarokkerekítése számként (a csillogás rétegnek, hogy ne legyen téglalap).
const cornerOf = (flat) => {
  const vals = RADIUS_KEYS.map((k) => flat[k]).filter((v) => typeof v === 'number');
  return vals.length ? Math.max(...vals) : 0;
};

// { r, g, b } -> '#rrggbb'
const hex = (p) => '#' + [p.r, p.g, p.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

// Animált stílusérték (pl. Animated.Value a stílusban) a sima Paper-réteg nem bírja, ott marad az animált Pressable.
const isAnim = (x) => !!x && typeof x === 'object' && (typeof x.__getValue === 'function' || typeof x.interpolate === 'function');
const hasAnimated = (flat) =>
  Object.keys(flat).some((k) => {
    const v = flat[k];
    if (isAnim(v)) return true;
    return Array.isArray(v) && v.some((o) => o && typeof o === 'object' && Object.keys(o).some((kk) => isAnim(o[kk])));
  });

export function Btn({ style: styleIn, onPress, onPressIn, onPressOut, onHoverIn, onHoverOut, activeOpacity, noGlass, children, ...rest }) {
  const m3 = isM3('btn');
  const calm = !React.useContext(LookContext).press;
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const timer = useRef(null);
  const shown = useRef(false);
  const wasShown = useRef(false);
  const to = (v) =>
    !calm &&
    !m3 &&
    moveTo(scale, { toValue: v, useNativeDriver: true, speed: 60, bounciness: 0 }).start();
  useEffect(() => () => clearTimeout(timer.current), []);
  const depthOn = useDepth('btn');
  const flat0 = StyleSheet.flatten(styleIn) || {};
  // M3: a gomb-kerekítésű (SH.btn) elemek mind teljesen kerek (pirula / kör) gombok lesznek, bármekkora a magasságuk.
  const full = m3 && typeof flat0.borderRadius === 'number' && flat0.borderRadius === SH.btn;
  const style = full ? [styleIn, { borderRadius: M3_FULL }] : styleIn;
  const flat = full ? { ...flat0, borderRadius: M3_FULL } : flat0;
  const surface = flat.backgroundColor === C.btn || flat.backgroundColor === C.btnHi;
  const glass = depthOn && surface && partKit('btn') !== 'liquidglass';
  // Liquid Glass: minden látható hátterű, lekerekített gomb ugyanazt az üveget kapja, mint a kártyák.
  const bg = parseColor(flat.backgroundColor);
  const r = cornerOf(flat);
  const liquid = !noGlass && partKit('btn') === 'liquidglass' && (surface || (!!bg && bg.a >= 0.5 && r > 0));
  const hasWallpaper = !!useWallpaper().uri;
  const stage = useGlassStage();
  const source = React.useContext(GlassSourceContext);
  const off = useGlassOff();
  const live = !off && liquid && PANEL_GLASS && hasWallpaper && !!stage;
  const neutral = surface || flat.backgroundColor === C.card || flat.backgroundColor === C.gray;
  // A színes gombok (pl. zöld, piros) a saját színükkel színezik az üveget; világos színnél erősebben, hogy a sötét felirat olvasható maradjon.
  const tint = !live || neutral ? DIM : alpha(hex(bg), layerBase(flat.backgroundColor) === '#000000' ? 0.85 : 0.6);
  const plainBorder = !flat.borderColor || flat.borderColor === C.gray || String(flat.borderColor).startsWith('rgba(255,255,255');
  const liquidStyle = liquid && [
    FLAT_SHADOW,
    live
      ? { backgroundColor: 'transparent' }
      : surface && { backgroundColor: flat.backgroundColor === C.btnHi ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)' },
    // Az egyenletes keret elnyomná a sarkokban csillanó fényperemet.
    plainBorder && { borderColor: 'transparent', borderTopColor: 'transparent' },
    // Kikapcsolt üveghatás: a semleges és sötét gombok feketék. A világos / élénk színűek (zöld, fehér ...)
    // tömören megtartják a színüket, különben a sötét feliratuk eltűnne.
    off && (neutral || isDark(bg)) && { backgroundColor: flat.backgroundColor === C.btnHi ? AMOLED_ON : AMOLED },
  ];
  const Glass = live ? GlassLib.AndroidGlassView : null;
  const stateLayer = m3 && hovered && (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, radiusOf(flat), { backgroundColor: layerColor(flat.backgroundColor, STATE_HOVER) }]}
    />
  );
  const hoverIn = (e) => {
    setHovered(true);
    onHoverIn && onHoverIn(e);
  };
  const hoverOut = (e) => {
    setHovered(false);
    onHoverOut && onHoverOut(e);
  };
  // Material 3: Paper TouchableRipple (Androidon hullám, iOS-en állapotréteg), a gomb alakját követi.
  // A natív Paper-hullámot nem használjuk: Androidon a gomb HÁTTERE alá rajzol egy a nézet teljes téglalapját követő réteget,
  // ami a lekerekített gomb mögött fehér foltként / téglalapként látszik. Helyette a saját, a gomb alakját követő állapotréteg dolgozik.
  const USE_NATIVE_RIPPLE = false;
  if (USE_NATIVE_RIPPLE && m3 && PaperLib && PaperLib.TouchableRipple && !hasAnimated(flat)) {
    const Ripple = PaperLib.TouchableRipple;
    return (
      <Ripple
        {...rest}
        style={[style, !depthOn && FLAT_SHADOW, { overflow: 'hidden' }]}
        rippleColor={layerColor(flat.backgroundColor, STATE_PRESSED)}
        underlayColor={layerColor(flat.backgroundColor, STATE_PRESSED)}
        onHoverIn={hoverIn}
        onHoverOut={hoverOut}
        borderless={false}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        {/* A Paper TouchableRipple pontosan egy gyereket vár (React.Children.only), ezért Fragmentbe csomagoljuk. */}
        <>
          {children}
          {stateLayer}
        </>
      </Ripple>
    );
  }
  return (
    <AnimatedPressable
      {...rest}
      onHoverIn={hoverIn}
      onHoverOut={hoverOut}
      style={[
        style,
        !depthOn && FLAT_SHADOW,
        liquidStyle,
        m3 ? null : calm ? pressed && { opacity: activeOpacity || 0.6 } : { transform: [{ scale }] },
        m3 && { overflow: 'hidden' },
      ]}
      onPressIn={(e) => {
        if (calm || m3) setPressed(true);
        clearTimeout(timer.current);
        if (!m3) {
          timer.current = setTimeout(() => {
            shown.current = true;
            to(PRESS_SCALE);
          }, PRESS_DELAY);
        }
        onPressIn && onPressIn(e);
      }}
      onPressOut={(e) => {
        if (calm || m3) setPressed(false);
        clearTimeout(timer.current);
        wasShown.current = shown.current;
        if (shown.current) to(1);
        shown.current = false;
        onPressOut && onPressOut(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (!calm && !m3 && !wasShown.current) {
                Animated.sequence([
                  Animated.timing(scale, { toValue: PRESS_SCALE, duration: 80, useNativeDriver: true }),
                  Animated.delay(60),
                  Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true }),
                ]).start();
              }
              wasShown.current = false;
              onPress(e);
            }
          : undefined
      }
    >
      {live && (
        <View pointerEvents="none" collapsable={false} style={[StyleSheet.absoluteFill, plainBorder && outsetOf(borderInset(flat)), styles.behind]}>
          <Glass pointerEvents="none" backdropSource={`${source}-wall`} theme="dark" {...CARD_LOOK} tintColor={tint} fallbackColor={tint} cornerRadius={r} style={StyleSheet.absoluteFill} />
          {/* A kijelölt (világosabb) gomb megkülönböztethető marad. */}
          {flat.backgroundColor === C.btnHi && <View style={[StyleSheet.absoluteFill, { borderRadius: r, backgroundColor: 'rgba(255,255,255,0.14)' }]} />}
        </View>
      )}
      {children}
      {glass && <GlassSheen r={cornerOf(flat)} inset={borderInset(flat)} />}
      {liquid && <LiquidShine r={cornerOf(flat)} inset={plainBorder ? borderInset(flat) : null} />}
      {m3 && pressed ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, radiusOf(flat), { backgroundColor: layerColor(flat.backgroundColor, STATE_PRESSED) }]}
        />
      ) : (
        stateLayer
      )}
    </AnimatedPressable>
  );
}

// Az üveg a felirat mögött marad.
const styles = StyleSheet.create({ behind: { zIndex: -1 } });
