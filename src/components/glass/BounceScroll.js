import React from 'react';
import { ScrollView } from 'react-native';
import { partKit } from '../../theme/theme';

// Az Android 12+ a lista tetején / alján túlhúzva "megnyújtja" a tartalmat, és ilyenkor az élő üveg feketét
// rajzol, az elmosás pedig eltűnik. Liquid Glass kártyáknál ezért a nyújtás mindig ki van kapcsolva.
// Szándékosan csak a témától függ (nem a háttérkép betöltésétől), hogy az első pillanattól érvényes legyen.
export const BounceScroll = React.forwardRef(function BounceScroll({ as: As = ScrollView, noTopDrag, ...rest }, ref) {
  return <As ref={ref} {...rest} overScrollMode={partKit('card') === 'liquidglass' || partKit('btn') === 'liquidglass' ? 'never' : 'auto'} />;
});
