import React from 'react';
import { Platform, Linking } from 'react-native';

let WebBrowserLib = null;

try {
  WebBrowserLib = require('expo-web-browser');
} catch (e) {
  WebBrowserLib = null;
}

export const isGhHost = (u) => /^https?:\/\/(?:www\.)?github\.com(?:[/?#]|$)/i.test(String(u || ''));

export function openExternal(url) {
  const u = String(url || '');
  if (Platform.OS === 'android' && WebBrowserLib && WebBrowserLib.openBrowserAsync && isGhHost(u)) {
    return WebBrowserLib.openBrowserAsync(u).catch(() => Linking.openURL(u));
  }
  return Linking.openURL(u);
}

export let LINKS_IN_APP = true;

export const LinksPrefContext = React.createContext({ on: true, set: () => {} });

export const applyLinksInApp = (v) => {
  LINKS_IN_APP = v;
};
