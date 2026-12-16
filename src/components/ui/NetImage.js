import React from 'react';
import { Image as RNImage, PixelRatio } from 'react-native';
import { ExpoImage } from '../../lib/optional';

// A GitHub avatar-címek támogatják az `s` (méret, px) paramétert: a kis körökhöz nem kell a teljes méretű kép.
const AVATAR_HOST = /^https:\/\/avatars\.githubusercontent\.com\//;

export const sizedAvatar = (uri, dp) => {
  if (!dp || typeof uri !== 'string' || !AVATAR_HOST.test(uri)) return uri;
  const px = Math.min(460, Math.max(40, Math.ceil(dp * PixelRatio.get())));
  const clean = uri.replace(/([?&])s=\d+&?/, '$1').replace(/[?&]$/, '');
  return `${clean}${clean.includes('?') ? '&' : '?'}s=${px}`;
};

// Hálózati képek egységes kezelője: expo-image (gyorsítótárral), ennek hiányában RN Image.
//   size: a kép megjelenített mérete dp-ben (avatar-címeknél kisebb képet kér)
export function NetImage({ uri, size, resizeMode, style, onError, ...rest }) {
  const src = sizedAvatar(uri, size);
  if (ExpoImage) {
    return (
      <ExpoImage
        source={{ uri: src }}
        style={style}
        contentFit={resizeMode === 'contain' ? 'contain' : 'cover'}
        cachePolicy="memory-disk"
        transition={120}
        recyclingKey={src}
        onError={onError}
        {...rest}
      />
    );
  }
  return <RNImage source={{ uri: src }} style={style} resizeMode={resizeMode} onError={onError} {...rest} />;
}
