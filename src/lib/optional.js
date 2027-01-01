export let SafeAreaLib = null;

try {
  SafeAreaLib = require('react-native-safe-area-context');
} catch (e) {
  SafeAreaLib = null;
}

// Material 3 komponensek (Switch, Searchbar, Chip, BottomNavigation, TouchableRipple, ...).
// Telepítés: npx expo install react-native-paper react-native-safe-area-context
export let PaperLib = null;

try {
  PaperLib = require('react-native-paper');
} catch (e) {
  PaperLib = null;
}

// expo-image: memória- és lemezgyorsítótár, dekódolás háttérszálon. Ha nincs telepítve, marad a sima RN Image.
// Telepítés: npx expo install expo-image
let ExpoImageLib = null;

try {
  ExpoImageLib = require('expo-image');
} catch (e) {
  ExpoImageLib = null;
}

export const ExpoImage = ExpoImageLib && ExpoImageLib.Image ? ExpoImageLib.Image : null;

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

// Material You (Android 12+): a rendszer háttérkép-alapú színei. Dev buildben működik (nem Expo Go).
// Telepítés: npx expo install @pchmn/expo-material3-theme
export let MaterialYouLib = null;

try {
  MaterialYouLib = require('@pchmn/expo-material3-theme');
} catch (e) {
  MaterialYouLib = null;
}
// Fájl megosztása (iOS-en a mentés innen indul). Telepítés: npx expo install expo-sharing
export let ExpoSharing = null;

try {
  ExpoSharing = require('expo-sharing');
} catch (e) {
  ExpoSharing = null;
}

// Liquid Glass (Android): npx expo install expo-android-glass-view@2.2.1
export let GlassLib = null;

try {
  GlassLib = require('expo-android-glass-view');
} catch (e) {
  GlassLib = null;
}

// Böngészőmotor az összetett SVG-khez (szöveg, CSS). Telepítés: npx expo install react-native-webview
let WebViewLib = null;

try {
  WebViewLib = require('react-native-webview');
} catch (e) {
  WebViewLib = null;
}

export const WebView = WebViewLib && WebViewLib.WebView ? WebViewLib.WebView : null;

// Ikonok háttérszínének felismeréséhez (JPG, WebP stb. átalakítása PNG-vé).
// Telepítés: npx expo install expo-image-manipulator
export let ImageManipulator = null;

try {
  ImageManipulator = require('expo-image-manipulator');
} catch (e) {
  ImageManipulator = null;
}
