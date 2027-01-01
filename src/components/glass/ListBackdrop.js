import React from 'react';
import { View } from 'react-native';
import { PANEL_GLASS } from './LiquidShine';
import { Wallpaper } from '../Wallpaper';
import { GlassLib } from '../../lib/optional';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { partKit } from '../../theme/theme';

// A lista külön háttérforrás, hogy a fölötte lebegő kereső és pirula üvege a mögé görgő tartalmat mossa el.
export function ListBackdrop({ name, children }) {
  if (!PANEL_GLASS) return children;
  const Source = GlassLib.GlassBackdropSource;
  const glass = partKit('search') === 'liquidglass' || partKit('seg') === 'liquidglass' || partKit('head') === 'liquidglass';
  return (
    <Source name={name} style={[sharedStyles.flex, glass && { backgroundColor: C.bg }]}>
      {glass && <Wallpaper />}
      {children}
    </Source>
  );
}
