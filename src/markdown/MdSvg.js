import React, { useState, useEffect } from 'react';
import { View, Text, Platform, PixelRatio, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SvgXml } from 'react-native-svg';
import { tr } from '../i18n/index';
import { BADGE_RE } from './images';
import { MdBoundary } from './MdBoundary';
import { WebView } from '../lib/optional';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { encPath, ghRawUrl, isAbsUrl, resolveRepoPath } from '../utils/path';
import { decodeEnt, escRe } from '../utils/text';
import { themedStyles } from '../theme/theme';

const svgCache = new Map();

// A szöveget vagy CSS-t tartalmazó SVG-ket (pl. Trendshift, csillagtörténet) csak böngészőmotor rajzolja ki hűen.
// Az egyszerű jelvények maradnak natívak, mert sok WebView lelassítaná a görgetést.
const BROWSER_SVG_RE = /<(text|style|foreignObject)\b/i;
const SIMPLE_BADGE_RE = /img\.shields\.io|badgen\.net|badge\.fury\.io/i;

const svgPage = (xml) =>
  `<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}img{display:block;width:100vw;height:100vh;object-fit:contain}</style><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}">`;

// Csak a szélsőségesen nagy fájlokat hagyjuk ki; a megjelenített méretet a képpontkorlát tartja kordában.
const SVG_MAX_CHARS = 3000000;
// Az SVG nézet a saját méretével egyező bitképet foglal (képpontonként 4 bájt): 6 millió képpont kb. 24 MB.
const SVG_MAX_PIXELS = 6000000;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function fromBase64(text) {
  let bits = 0;
  let count = 0;
  let out = '';
  for (const ch of text.replace(/-/g, '+').replace(/_/g, '/')) {
    const v = B64.indexOf(ch);
    if (v < 0) continue;
    bits = ((bits << 6) | v) & 0xffffff;
    count += 6;
    if (count >= 8) {
      count -= 8;
      out += `%${((bits >> count) & 255).toString(16).padStart(2, '0')}`;
    }
  }
  return decodeURIComponent(out);
}

const attrOf = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] != null ? m[1] : m[2]) : null;
};

// A jelvények ikonja <image>-ként beágyazott SVG, amit a react-native-svg nem rajzol ki.
// Ezért az ikon alakzatait közvetlenül a jelvény SVG-jébe másoljuk, a helyére és méretére igazítva.
function inlineSvgImages(xml) {
  return xml.replace(/<image\b([^>]*?)(?:\/>|>\s*<\/image>)/gi, (whole, attrs) => {
    const href = attrOf(attrs, 'xlink:href') || attrOf(attrs, 'href') || '';
    const data = href.match(/^data:image\/svg\+xml([^,]*),([\s\S]*)$/i);
    if (!data) return whole;
    try {
      const inner = /;base64/i.test(data[1]) ? fromBase64(data[2]) : decodeURIComponent(data[2]);
      const root = inner.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/i);
      if (!root) return whole;
      const num = (tag, name) => parseFloat(attrOf(tag, name)) || 0;
      const box = (attrOf(root[1], 'viewBox') || '').trim().split(/[\s,]+/).map(Number);
      const [bx, by, bw, bh] = box.length === 4 ? box : [0, 0, num(root[1], 'width'), num(root[1], 'height')];
      const w = num(attrs, 'width');
      const h = num(attrs, 'height');
      if (!bw || !bh || !w || !h) return whole;
      const scale = Math.min(w / bw, h / bh);
      const x = num(attrs, 'x') + (w - bw * scale) / 2;
      const y = num(attrs, 'y') + (h - bh * scale) / 2;
      // Az ikon gyökerén megadott színek a másolásnál is megmaradnak; alapértelmezés a fekete, mint a böngészőben.
      const paint = ['fill', 'stroke', 'stroke-width', 'fill-rule']
        .map((name) => [name, attrOf(root[1], name) || (name === 'fill' ? '#000' : null)])
        .filter(([, value]) => value)
        .map(([name, value]) => ` ${name}="${value}"`)
        .join('');
      const body = root[2].replace(/<title[\s\S]*?<\/title>/gi, '');
      return `<g transform="translate(${x} ${y}) scale(${scale}) translate(${-bx} ${-by})"${paint}>${body}</g>`;
    } catch (e) {
      return whole;
    }
  });
}

function prepSvg(xml) {
  if (String(xml).length > SVG_MAX_CHARS) throw new Error('svg too big');
  let s = String(xml)
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .trim();
  const m = s.match(/<svg\b[^>]*>/i);
  if (!m) throw new Error('svg');
  const tag = m[0];
  const num = (a) => {
    const t = tag.match(new RegExp(`\\s${a}\\s*=\\s*["']([\\d.]+)(?:px)?["']`, 'i'));
    return t ? parseFloat(t[1]) : 0;
  };
  let w = num('width');
  let h = num('height');
  const vb = tag.match(/\sviewBox\s*=\s*["']\s*([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)[\s,]+([-\d.eE]+)\s*["']/i);
  if (vb) {
    const vw = parseFloat(vb[3]);
    const vh = parseFloat(vb[4]);
    if (!w || !h) {
      if (w && vw) h = (w * vh) / vw;
      else if (h && vh) w = (h * vw) / vh;
      else {
        w = vw;
        h = vh;
      }
    }
  } else if (w && h) {
    s = s.replace(tag, tag.replace(/<svg/i, `<svg viewBox="0 0 ${w} ${h}"`));
  }
  if (!w || !h) throw new Error('svg size');
  const ff = Platform.OS === 'ios' ? 'Verdana' : 'sans-serif';
  s = s.replace(/font-family\s*=\s*"[^"]*"/g, `font-family="${ff}"`).replace(/font-family\s*=\s*'[^']*'/g, `font-family="${ff}"`);
  return { xml: inlineSvgImages(s), raw: String(xml), w, h };
}

function fetchSvg(clean, ctx) {
  const key = `${ctx.owner}/${ctx.name}/${ctx.ref || ''}/${ctx.dir}|${clean}`;
  if (svgCache.has(key)) return svgCache.get(key);
  const p = (async () => {
    let xml = null;
    if (/^data:image\/svg\+xml/i.test(clean)) {
      const body = clean.slice(clean.indexOf(',') + 1);
      xml = /;base64,/i.test(clean) ? null : decodeURIComponent(body);
      if (xml == null) throw new Error('data');
    } else {
      const same = isAbsUrl(clean)
        ? clean.match(
            new RegExp(
              `^https?://(?:github\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/(?:blob|raw)/[^/]+/|raw\\.githubusercontent\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/[^/]+/)(.+)$`,
              'i'
            )
          )
        : null;
      if (!isAbsUrl(clean) || same) {
        const path = same ? resolveRepoPath(same[1], '') : resolveRepoPath(clean, ctx.dir);
        // Először a közvetlen fájlcím; privát repónál ez nem sikerül, akkor jön az API.
        try {
          const res = await fetch(`https://raw.githubusercontent.com/${ctx.owner}/${ctx.name}/${ctx.ref || 'HEAD'}/${encPath(path)}`);
          if (res.ok) xml = await res.text();
        } catch (e) {}
        try {
          if (xml == null) xml = await ghGet(`/repos/${ctx.owner}/${ctx.name}/contents/${encPath(path)}${ctx.ref ? `?ref=${encodeURIComponent(ctx.ref)}` : ''}`, ctx.token, true);
        } catch (e) {
          if (!same) throw e;
        }
      }
      if (xml == null) {
        const res = await fetch(ghRawUrl(clean), { headers: { Accept: 'image/svg+xml,*/*' } });
        if (!res.ok) throw new Error(String(res.status));
        xml = await res.text();
      }
    }
    return prepSvg(xml);
  })();
  svgCache.set(key, p);
  if (svgCache.size > 200) svgCache.delete(svgCache.keys().next().value);
  p.catch(() => svgCache.delete(key));
  return p;
}

export function MdSvg({ src, alt, width, ctx, center }) {
  const [svg, setSvg] = useState(null);
  const [failed, setFailed] = useState(false);
  const { width: winW } = useWindowDimensions();
  useEffect(() => {
    let alive = true;
    setSvg(null);
    setFailed(false);
    fetchSvg(src, ctx)
      .then((v) => alive && setSvg(v))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [src, ctx.owner, ctx.name, ctx.dir, ctx.token, ctx.ref]);

  const fallback = () => {
    if (BADGE_RE.test(src)) {
      if (!alt) return null;
      return (
        <View style={styles.mdBadge}>
          <Text style={styles.mdBadgeText} numberOfLines={1}>{decodeEnt(alt)}</Text>
        </View>
      );
    }
    return (
      <View style={sharedStyles.mdImgFail}>
        <Ionicons name="image-outline" size={15} color={C.muted} />
        <Text style={sharedStyles.mdImgFailText} numberOfLines={1}>{alt ? decodeEnt(alt) : tr('SVG kép')}</Text>
      </View>
    );
  };

  if (failed) return fallback();
  if (!svg) return <View style={{ width: 64, height: BADGE_RE.test(src) ? 20 : 40 }} />;
  const ww = Number(width) || 0;
  const rawW = ww || svg.w;
  const rawH = (svg.h * rawW) / svg.w;
  // A maxWidth önmagában nem elég: a magasság a le nem vágott szélességből is számolódhat,
  // ezért a méretet még az elrendezés előtt a képernyőhöz és a képpontkorláthoz igazítjuk.
  const density = PixelRatio.get();
  const k = Math.min(1, winW / rawW, Math.sqrt(SVG_MAX_PIXELS / (rawW * rawH * density * density)));
  const w = rawW * k;
  const h = rawH * k;
  return (
    <View style={{ width: w, maxWidth: '100%', maxHeight: h, aspectRatio: w / h, alignSelf: center ? 'center' : 'flex-start' }}>
      <MdBoundary resetKey={svg.xml} fallback={fallback}>
        {WebView && BROWSER_SVG_RE.test(svg.raw) && !SIMPLE_BADGE_RE.test(src) && svg.h > 40 ? (
          // pointerEvents="none": a koppintás a képet körülvevő hivatkozáshoz jut el.
          <View pointerEvents="none" style={{ width: '100%', height: '100%' }}>
            <WebView
              source={{ html: svgPage(svg.raw) }}
              originWhitelist={['*']}
              javaScriptEnabled={false}
              scrollEnabled={false}
              style={{ flex: 1, backgroundColor: 'transparent' }}
            />
          </View>
        ) : (
          <SvgXml xml={svg.xml} width="100%" height="100%" onError={() => setFailed(true)} />
        )}
      </MdBoundary>
    </View>
  );
}

const styles = themedStyles(() => ({
  mdBadge: { backgroundColor: C.gray, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8, maxWidth: '100%' },
  mdBadgeText: { color: C.soft, fontSize: 11, fontWeight: '700' },
}));
