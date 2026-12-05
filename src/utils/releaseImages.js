import { escRe } from './text';

const relAssetName = (n) => String(n || '').replace(/\s+/g, '.');

export const relImgUrl = (owner, name, tag, fname) =>
  `https://github.com/${owner}/${name}/releases/download/${encodeURIComponent(tag || 'untagged')}/${encodeURIComponent(relAssetName(fname))}`;

const relImgRe = (owner, name, fname) =>
  new RegExp(`https://github\\.com/${escRe(owner)}/${escRe(name)}/releases/download/[^/\\s)]+/${escRe(encodeURIComponent(relAssetName(fname)))}`, 'g');

export function fixRelImgs(text, owner, name, tag, files) {
  let out = String(text || '');
  (files || []).forEach((f) => {
    if (f.isImage) out = out.replace(relImgRe(owner, name, f.name), () => relImgUrl(owner, name, tag, f.name));
  });
  return out;
}

export function localRelImgs(text, owner, name, files) {
  let out = String(text || '');
  (files || []).forEach((f) => {
    if (f.isImage && f.uri) out = out.replace(relImgRe(owner, name, f.name), () => f.uri);
  });
  return out;
}
