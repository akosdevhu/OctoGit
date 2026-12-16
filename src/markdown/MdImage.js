import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tr } from '../i18n/index';
import { MdSvg } from './MdSvg';
import { loadRepoImage } from './images';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ghRawUrl, isAbsUrl, resolveRepoPath } from '../utils/path';
import { decodeEnt, escRe } from '../utils/text';
import { themedStyles } from '../theme/theme';

export function MdImage({ src, alt, width, href, ctx, center }) {
  const clean = String(src || '').trim();
  const isSvg = /\.svg(\?|#|$)/i.test(clean) || /img\.shields\.io|badgen\.net/i.test(clean);
  const [uri, setUri] = useState(null);
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setUri(null);
    setSize(null);
    setFailed(false);
    if (!clean || isSvg) return undefined;
    if (/^(data:|file:|content:|ph:|assets-library:)/i.test(clean)) {
      setUri(clean);
      return undefined;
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
    loadRepoImage(ctx.owner, ctx.name, path, ctx.token, ctx.ref)
      .then((u) => alive && setUri(u))
      .catch(() => {
        if (!alive) return;
        if (same) setUri(ghRawUrl(clean));
        else setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [clean, isSvg, ctx.owner, ctx.name, ctx.dir, ctx.token, ctx.ref]);

  useEffect(() => {
    if (!uri) return undefined;
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => alive && (w && h ? setSize({ w, h }) : setFailed(true)),
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  const open = href ? () => ctx.onLink(href) : undefined;
  let body;
  if (isSvg) {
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
