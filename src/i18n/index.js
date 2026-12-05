import React from 'react';
import { Platform, NativeModules } from 'react-native';
import { EN, EN_RULES } from './en';

export let CUR_LANG = 'hu';

export const LangContext = React.createContext({ lang: 'hu', pref: 'system', setPref: () => {} });

export const useLang = () => React.useContext(LangContext);

export const deviceLang = () => {
  let loc = '';
  try {
    if (Platform.OS === 'ios') {
      const st = NativeModules.SettingsManager && NativeModules.SettingsManager.settings;
      loc = (st && (st.AppleLocale || (st.AppleLanguages && st.AppleLanguages[0]))) || '';
    } else {
      loc = (NativeModules.I18nManager && NativeModules.I18nManager.localeIdentifier) || '';
    }
    if (!loc && typeof Intl !== 'undefined') {
      loc = Intl.DateTimeFormat().resolvedOptions().locale || '';
    }
  } catch (e) {
    loc = '';
  }
  return String(loc).toLowerCase().startsWith('hu') ? 'hu' : 'en';
};

export const tr = (s) => {
  if (CUR_LANG !== 'en' || typeof s !== 'string' || !s) return s;
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  for (let i = 0; i < EN_RULES.length; i++) {
    const m = s.match(EN_RULES[i][0]);
    if (m) return EN_RULES[i][1](m);
  }
  if (s.indexOf('  ·  ') !== -1) return s.split('  ·  ').map(tr).join('  ·  ');
  return s;
};

export const T2 = (hu, en) => (CUR_LANG === 'en' ? en : hu);

export const applyCurLang = (v) => {
  CUR_LANG = v;
};
