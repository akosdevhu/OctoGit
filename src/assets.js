import { Image } from 'react-native';

export const OCTOGIT_LOGO = require('../assets/icon.png');

// Háttér nélküli polip (átlátszó PNG) – a bejelentkezőben és a Flappy Octóban ezt használjuk, a kép teljes méretében
export const OCTO_SPRITE = require('../assets/octo.png');

const OCTO_SPRITE_SRC = Image.resolveAssetSource(OCTO_SPRITE) || { width: 66, height: 53 };

export const OCTO_SPRITE_RATIO = OCTO_SPRITE_SRC.height / OCTO_SPRITE_SRC.width;
