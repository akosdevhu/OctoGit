import React from 'react';
import { KitScope, LookContext } from '../../theme/theme';
import { buildPaperTheme } from '../../theme/paperTheme';
import { PaperLib } from '../../lib/optional';

// A benne lévő komponensek a megadott kittel rajzolódnak. A tartalmat mindig külön komponensként add át:
// amit a szülő a saját rajzolásakor olvas ki (pl. sharedStyles.x), az még az aktív kitből jönne.
export function InKit({ kit, children }) {
  const Paper = PaperLib && PaperLib.ThemeProvider;
  const body = Paper ? <Paper theme={buildPaperTheme(kit.colors, kit.scheme)}>{children}</Paper> : children;
  return (
    <KitScope.Provider value={kit}>
      <LookContext.Provider value={kit.look}>{body}</LookContext.Provider>
    </KitScope.Provider>
  );
}
