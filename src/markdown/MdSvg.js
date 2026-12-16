import React, { useState, useEffect } from 'react';
import { View, Text, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SvgXml } from 'react-native-svg';
import { tr } from '../i18n/index';
import { BADGE_RE } from './images';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { encPath, ghRawUrl, isAbsUrl, resolveRepoPath } from '../utils/path';
import { decodeEnt, escRe } from '../utils/text';
import { themedStyles } from '../theme/theme';

const svgCache = new Map();

function prepSvg(xml) {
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
  return { xml: s, w, h };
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
        try {
          xml = await ghGet(`/repos/${ctx.owner}/${ctx.name}/contents/${encPath(path)}${ctx.ref ? `?ref=${encodeURIComponent(ctx.ref)}` : ''}`, ctx.token, true);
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
  if (svgCache.size > 60) svgCache.delete(svgCache.keys().next().value);
  p.catch(() => svgCache.delete(key));
  return p;
}

export function MdSvg({ src, alt, width, ctx, center }) {
  const [svg, setSvg] = useState(null);
  const [failed, setFailed] = useState(false);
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

  if (failed) {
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
  }
  if (!svg) return <View style={{ width: 64, height: BADGE_RE.test(src) ? 20 : 40 }} />;
  const ww = Number(width) || 0;
  const w = ww || svg.w;
  const h = ww ? (svg.h * ww) / svg.w : svg.h;
  return (
    <View style={{ width: w, maxWidth: '100%', aspectRatio: w / h, alignSelf: center ? 'center' : 'flex-start' }}>
      <SvgXml xml={svg.xml} width="100%" height="100%" onError={() => setFailed(true)} />
    </View>
  );
}

const styles = themedStyles(() => ({
  mdBadge: { backgroundColor: C.gray, borderRadius: 6, paddingVertical: 3, paddingHorizontal: 8, maxWidth: '100%' },
  mdBadgeText: { color: C.soft, fontSize: 11, fontWeight: '700' },
}));
