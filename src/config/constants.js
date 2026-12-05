import { Platform } from 'react-native';

export const GH_API = 'https://api.github.com';

export const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

export const FILE_MAX_BYTES = 200000;

export const FILE_MAX_CHARS = 60000;

export const MD_MAX_LINES = 2500;

export const FILES_PREVIEW = 5;

export const IMG_EXT = /\.(png|jpe?g|gif|webp|bmp|ico|avif)$/i;

export const MD_EXT = /\.(md|markdown|mdx)$/i;

export const MIME = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif',
};

export const HU_MONTHS = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];

export const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const UPLOAD_FILE_MAX = 25 * 1024 * 1024;

export const UPLOAD_FILES_MAX = 100;

export const RELEASE_FILE_MAX = 200 * 1024 * 1024;

export const OCTOGIT_REPO = {
  id: 'akosdevhu/OctoGit',
  owner: 'akosdevhu',
  name: 'OctoGit',
  desc: '',
  lang: '–',
  stars: 0,
  forks: 0,
  topics: [],
  url: 'https://github.com/akosdevhu/OctoGit',
  avatar: 'https://github.com/akosdevhu.png?size=80',
};
