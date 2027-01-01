import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tr } from '../i18n/index';
import { MdSvg } from './MdSvg';
import { loadRepoImage } from './images';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { encPath, ghRawUrl, isAbsUrl, resolveRepoPath } from '../utils/path';
import { decodeEnt, escRe } from '../utils/text';
import { themedStyles } from '../theme/theme';

const sizeCache = new Map(); // a már ismert képméretek: visszalépéskor nem kell újra lekérni

export function MdImage({ src, alt, width, href, ctx, center }) {
  // A HTML-ben írt címekben a `&` gyakran `&amp;` alakban szerepel.
  const clean = decodeEnt(String(src || '')).trim();
  const isSvg = /\.svg(\?|#|$)/i.test(clean) || /img\.shields\.io|badgen\.net|trendshift\.io\/api\/badge|api\.star-history\.com\/svg/i.test(clean);
  const [uri, setUri] = useState(null);
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);
  // Sok kép SVG, pedig a címe nem .svg-re végződik: ha sima képként nem tölthető be, SVG-ként is megpróbáljuk.
  const [asSvg, setAsSvg] = useState(false);

  const apiFallback = useRef(null); // privát repónál a közvetlen cím nem működik, ekkor az API-n át töltünk

  useEffect(() => {
    let alive = true;
    apiFallback.current = null;
    setUri(null);
    setSize(null);
    setFailed(false);
    setAsSvg(false);
    if (!clean || isSvg) return undefined;
    if (/^(data:|file:|content:|ph:|assets-library:)/i.test(clean)) {
      setUri(clean);
      return undefined;
    }
    // A feltöltött csatolmányok külön ágon vannak (akár privát repóban), ezért az API-n át, arról az ágról töltjük.
    const att = clean.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/octogit-attachments\/([^?#]+)/i);
    if (att) {
      loadRepoImage(att[1], att[2], att[3], ctx.token, 'octogit-attachments')
        .then((u) => alive && setUri(u))
        .catch(() => alive && setUri(clean));
      return () => {
        alive = false;
      };
    }
    const same = isAbsUrl(clean)
      ? clean.match(
          new RegExp(
            `^https?://(?:github\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/(?:blob|raw)/[^/]+/|raw\\.githubusercontent\\.com/${escRe(ctx.owner)}/${escRe(ctx.name)}/[^/]+/)(.+)$`,
            'i'
          )
        )
      : null;
    if (isAbsUrl(clean) && !same) {
      setUri(ghRawUrl(clean));
      return undefined;
    }
    const path = same ? resolveRepoPath(same[1], '') : resolveRepoPath(clean, ctx.dir);
    // Először a közvetlen fájlcím (gyors, bináris, a telefon gyorsítótárazza).
    apiFallback.current = () =>
      loadRepoImage(ctx.owner, ctx.name, path, ctx.token, ctx.ref)
        .then((u) => alive && setUri(u))
        .catch(() => {
          if (!alive) return;
          if (same) setUri(ghRawUrl(clean));
          else setFailed(true);
        });
    setUri(`https://raw.githubusercontent.com/${ctx.owner}/${ctx.name}/${ctx.ref || 'HEAD'}/${encPath(path)}`);
    return () => {
      alive = false;
    };
  }, [clean, isSvg, ctx.owner, ctx.name, ctx.dir, ctx.token, ctx.ref]);

  useEffect(() => {
    if (!uri) return undefined;
    let alive = true;
    const trySvg = () => (/^https?:/i.test(uri) ? setAsSvg(true) : setFailed(true));
    const known = sizeCache.get(uri);
    if (known) {
      setSize(known);
      return undefined;
    }
    const fail = () => {
      const next = apiFallback.current;
      apiFallback.current = null;
      if (next) next();
      else trySvg();
    };
    Image.getSize(
      uri,
      (w, h) => {
        if (!w || !h) return alive && fail();
        if (!uri.startsWith('data:')) sizeCache.set(uri, { w, h });
        if (alive) setSize({ w, h });
      },
      () => alive && fail()
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  const open = href ? () => ctx.onLink(href) : undefined;
  let body;
  if (isSvg || asSvg) {
    body = <MdSvg src={clean} alt={alt} width={width} ctx={ctx} center={center} />;
  } else if (failed) {
    body = (
      <View style={sharedStyles.mdImgFail}>
        <Ionicons name="image-outline" size={15} color={C.muted} />
        <Text style={sharedStyles.mdImgFailText} numberOfLines={1}>{alt ? decodeEnt(alt) : tr('A kép nem tölthető be')}</Text>
      </View>
    );
  } else if (!uri || !size) {
    body = (
      <View style={styles.mdImgLoad}>
        <ActivityIndicator size="small" color={C.dim} />
      </View>
    );
  } else {
    body = (
      <Image
        source={{ uri }}
        resizeMode="contain"
        // Androidon a túl nagy bitkép összeomlást okoz, ezért a megjelenítési méretre kicsinyítve dekódoljuk.
        resizeMethod="resize"
        style={{
          width: '100%',
          maxWidth: width || size.w,
          aspectRatio: size.w / size.h,
          alignSelf: center ? 'center' : 'flex-start',
        }}
      />
    );
  }
  const wrapStyle = { maxWidth: '100%' };
  return open ? (
    <Pressable onPress={open} style={wrapStyle}>{body}</Pressable>
  ) : (
    <View style={wrapStyle}>{body}</View>
  );
}

const styles = themedStyles(() => ({
  mdImgLoad: { width: 64, height: 40, alignItems: 'center', justifyContent: 'center' },
}));
