import { Platform, Vibration } from 'react-native';

let HapticsLib = null;

try {
  HapticsLib = require('expo-haptics');
} catch (e) {
  HapticsLib = null;
}

export function octoBuzz(kind) {
  try {
    const H = HapticsLib;
    if (H && H.impactAsync) {
      const I = H.ImpactFeedbackStyle || {};
      const N = H.NotificationFeedbackType || {};
      const go = (pr) => {
        if (pr && pr.catch) pr.catch(() => {});
      };
      if (kind === 'flap') go(H.impactAsync(I.Light));
      else if (kind === 'score') go(H.impactAsync(I.Medium));
      else if (kind === 'hit') {
        go(H.notificationAsync(N.Error));
        setTimeout(() => go(H.impactAsync(I.Heavy)), 110);
      } else if (kind === 'ground') {
        go(H.impactAsync(I.Heavy));
        setTimeout(() => go(H.impactAsync(I.Light)), 90);
      } else if (kind === 'best') go(H.notificationAsync(N.Success));
      return;
    }
    if (kind === 'hit' || kind === 'ground') Vibration.vibrate(Platform.OS === 'android' ? [0, 70, 45, 120] : undefined);
    else if (kind === 'score' && Platform.OS === 'android') Vibration.vibrate(12);
  } catch (e) {}
}
