import React, { useState, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HeadBtn } from '../../components/glass/GlassTop';
import { PillSourceContext } from '../../components/glass/GlassPill';
import { T2 } from '../../i18n/index';
import { sharedStyles } from '../../styles/shared';
import { ic } from '../../theme/icons';

// Ennyinél messzebb a beszélgetés aljától jelenik meg a gomb.
const SHOW_FROM = 160;

// Lebegő "ugrás a legaljára" gomb, minden témában. A görgetés adatait ref-en keresztül kapja,
// így görgetés közben csak ez a gomb rajzolódik újra, nem az egész beszélgetés.
export const JumpToBottom = React.forwardRef(function JumpToBottom({ hidden, scrollRef, source, bottom }, ref) {
  const [show, setShow] = useState(false);
  const m = useRef({ y: 0, view: 0, content: 0 }).current;
  useImperativeHandle(
    ref,
    () => {
      const check = () => setShow(m.view > 0 && m.content - m.view - m.y > SHOW_FROM);
      return {
        scroll: (e) => {
          const n = e.nativeEvent;
          m.y = n.contentOffset.y;
          m.view = n.layoutMeasurement.height;
          m.content = n.contentSize.height;
          check();
        },
        layout: (e) => {
          m.view = e.nativeEvent.layout.height;
          check();
        },
        content: (w, h) => {
          m.content = h;
          check();
        },
      };
    },
    [m]
  );
  if (hidden || !show) return null;
  return (
    <PillSourceContext.Provider value={source}>
      <View pointerEvents="box-none" style={{ position: 'absolute', right: 14, bottom, zIndex: 5, elevation: 5 }}>
        <HeadBtn
          style={sharedStyles.roundBtn}
          onPress={() => scrollRef.current && scrollRef.current.scrollToEnd({ animated: true })}
          accessibilityLabel={T2('Ugrás a legaljára', 'Jump to bottom')}
        >
          <Ionicons name="arrow-down" size={20} color={ic('arrow-down')} />
        </HeadBtn>
      </View>
    </PillSourceContext.Provider>
  );
});
