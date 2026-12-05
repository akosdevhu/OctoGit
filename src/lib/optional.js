export let SafeAreaLib = null;

try {
  SafeAreaLib = require('react-native-safe-area-context');
} catch (e) {
  SafeAreaLib = null;
}

let BlurLib = null;

try {
  BlurLib = require('expo-blur');
} catch (e) {
  BlurLib = null;
}

export const BlurView = BlurLib && BlurLib.BlurView ? BlurLib.BlurView : null;

export const BlurTarget = BlurLib && BlurLib.BlurTargetView ? BlurLib.BlurTargetView : null;

export let FS = null;

try {
  FS = require('expo-file-system/legacy');
} catch (e) {
  try {
    FS = require('expo-file-system');
  } catch (e2) {
    FS = null;
  }
}

export let ExpoConstants = null;

try {
  ExpoConstants = require('expo-constants');
} catch (e) {
  ExpoConstants = null;
}

export let ExpoUpdates = null;

try {
  ExpoUpdates = require('expo-updates');
} catch (e) {
  ExpoUpdates = null;
}
