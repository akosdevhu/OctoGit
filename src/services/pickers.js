import { FS } from '../lib/optional';

let DocPicker = null;

try {
  DocPicker = require('expo-document-picker');
} catch (e) {
  DocPicker = null;
}

let ImgPicker = null;

try {
  ImgPicker = require('expo-image-picker');
} catch (e) {
  ImgPicker = null;
}

export async function pickFiles() {
  if (!DocPicker) throw new Error('nopicker');
  const r = await DocPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: '*/*' });
  if (!r || r.canceled || r.type === 'cancel') return [];
  const list = r.assets || (r.uri ? [r] : []);
  return list.map((a) => ({ uri: a.uri, name: a.name, size: a.size || 0, mime: a.mimeType || '' }));
}

const IMG_MIME_EXT = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif' };

const IMG_EXT_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif' };

export async function pickImages() {
  if (!ImgPicker) throw new Error('noimgpicker');
  const perm = ImgPicker.requestMediaLibraryPermissionsAsync ? await ImgPicker.requestMediaLibraryPermissionsAsync() : { granted: true };
  if (perm && perm.granted === false && perm.accessPrivileges !== 'limited') throw new Error('noperm');
  const r = await ImgPicker.launchImageLibraryAsync({
    mediaTypes: ImgPicker.MediaType ? ['images'] : ImgPicker.MediaTypeOptions.Images,
    allowsMultipleSelection: true,
    selectionLimit: 20,
    quality: 1,
    exif: false,
  });
  if (!r || r.canceled) return [];
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const used = new Set();
  return (r.assets || []).map((a, i) => {
    const uriName = String(a.uri || '').split('?')[0].split('/').pop() || '';
    const uriExt = (uriName.match(/\.([A-Za-z0-9]{2,5})$/) || [])[1];
    const mime = a.mimeType || IMG_EXT_MIME[(uriExt || '').toLowerCase()] || 'image/jpeg';
    const ext = (IMG_MIME_EXT[mime.toLowerCase()] || uriExt || 'jpg').toLowerCase();
    let nm = String(a.fileName || '').replace(/[\\/]/g, '_').trim();
    if (!nm || /^image\.(jpe?g|png)$/i.test(nm)) nm = `kep-${stamp}-${i + 1}.${ext}`;
    else if (!/\.[A-Za-z0-9]{2,5}$/.test(nm)) nm = `${nm}.${ext}`;
    while (used.has(nm.toLowerCase())) nm = nm.replace(/(\.[^.]+)?$/, (x) => `-${i + 1}${x}`);
    used.add(nm.toLowerCase());
    return { uri: a.uri, name: nm, size: a.fileSize || 0, mime, isImage: true };
  });
}

export async function readBase64(uri) {
  if (FS && FS.readAsStringAsync) {
    return FS.readAsStringAsync(uri, { encoding: 'base64' });
  }
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result).split(',')[1] || '');
    fr.onerror = () => reject(new Error('read'));
    fr.readAsDataURL(blob);
  });
}
