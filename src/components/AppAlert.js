import { LiquidShine, LiquidPanel, PANEL_GLASS } from './glass/LiquidShine';
import { GlassPortal } from './glass/GlassLayer';
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Modal, Alert, Animated, StyleSheet } from 'react-native';
import { Btn } from './ui/Btn';
import { C, GLASS, SQ } from '../theme/colors';
import { useGlassOff, AMOLED } from '../storage/glassOff';
import { isM3, themedStyles, partKit } from '../theme/theme';

let ALERT_HOST = null;

export function appAlert(title, message, buttons) {
  const btns = buttons && buttons.length ? buttons : [{ text: 'OK' }];
  if (ALERT_HOST) ALERT_HOST(title, message, btns);
  else Alert.alert(title, message, btns);
}

export function AppAlertHost() {
  const [cfg, setCfg] = useState(null);
  const queue = useRef([]);
  const openRef = useRef(false);
  useEffect(() => {
    ALERT_HOST = (title, message, buttons) => {
      if (openRef.current) {
        queue.current.push({ title, message, buttons });
        return;
      }
      openRef.current = true;
      setCfg({ title, message, buttons });
    };
    return () => {
      ALERT_HOST = null;
    };
  }, []);
  const close = (btn) => {
    setCfg(null);
    setTimeout(() => {
      openRef.current = false;
      if (btn && btn.onPress) btn.onPress();
      const next = queue.current.shift();
      if (next) {
        openRef.current = true;
        setCfg(next);
      }
    }, 280);
  };
  const glass = partKit('dialog') === 'liquidglass' && PANEL_GLASS;
  // Az üveges alert kilépő áttűnése alatt még az utolsó tartalom látszik.
  const last = useRef(null);
  if (cfg) last.current = cfg;
  const shown = cfg || (glass ? last.current : null);
  const cancelBtn = shown && shown.buttons.find((b) => b.style === 'cancel');
  const card = <AlertCard shown={shown} onPress={close} />;
  const dismiss = () => cfg && close(cancelBtn);
  if (glass) {
    return (
      <GlassFade visible={!!cfg} onBack={dismiss}>
        {card}
      </GlassFade>
    );
  }
  return (
    <Modal visible={!!cfg} transparent animationType="fade" statusBarTranslucent onRequestClose={dismiss}>
      {card}
    </Modal>
  );
}

// Maga az ablak. inline: beágyazott minta (élő üveg és sötétítés nélkül).
export function AlertCard({ shown, onPress, inline }) {
  const liquid = partKit('dialog') === 'liquidglass';
  const glass = liquid && PANEL_GLASS && !inline;
  const off = useGlassOff();
  const buttons = shown ? shown.buttons : [];
  const m3 = isM3('dialog');
  const row = m3 || buttons.length === 2;
  return (
    <View style={[styles.alertBack, inline && INLINE_BACK]}>
      <View style={[styles.alertCard, liquid && { backgroundColor: 'rgba(30,30,30,0.9)', borderWidth: 0 }, glass && { backgroundColor: 'transparent' }, liquid && off && !glass && { backgroundColor: AMOLED }]}>
        {glass ? <LiquidPanel r={m3 ? 28 : 22} /> : liquid && <LiquidShine r={22} />}
        {!!shown && !!shown.title && <Text style={styles.alertTitle}>{shown.title}</Text>}
        {!!shown && !!shown.message && <Text style={styles.alertBody}>{shown.message}</Text>}
        <View style={[styles.alertBtns, row && { flexDirection: 'row' }, m3 && styles.alertBtnsM3]}>
          {buttons.map((b, i) => {
            const cancel = b.style === 'cancel';
            const destructive = b.style === 'destructive';
            return (
              <Btn
                key={i}
                style={
                  m3
                    ? [styles.alertBtnM3]
                    : [
                        styles.alertBtn,
                        row && { flex: 1 },
                        { backgroundColor: destructive ? '#da3633' : cancel ? C.gray : C.btn },
                        !cancel && !destructive && GLASS,
                      ]
                }
                onPress={() => onPress && onPress(b)}
              >
                <Text
                  style={[
                    styles.alertBtnText,
                    m3 && styles.alertBtnTextM3,
                    m3 && destructive && { color: C.red },
                    !m3 && destructive && { color: '#fff' },
                  ]}
                >
                  {b.text}
                </Text>
              </Btn>
            );
          })}
        </View>
      </View>
    </View>
  
  );
}

const INLINE_BACK = { flex: 0, padding: 0, backgroundColor: 'transparent', alignSelf: 'stretch' };

// Áttűnő réteg a legfelső ablakon (a Modal "fade" animációja helyett).
function GlassFade({ visible, onBack, children }) {
  const p = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(p, { toValue: visible ? 1 : 0, duration: 200, useNativeDriver: true }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [visible, p]);
  if (!mounted && !visible) return null;
  return (
    <GlassPortal top onBack={onBack}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: p }]}
        pointerEvents={visible ? 'auto' : 'none'}
        onStartShouldSetResponder={() => true}
      >
        {children}
      </Animated.View>
    </GlassPortal>
  );
}

const styles = themedStyles(() => ({
  alertBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  alertCard: {
    width: '100%',
    maxWidth: isM3('dialog') ? 312 : 340,
    backgroundColor: isM3('dialog') ? C.gray : C.card,
    borderRadius: isM3('dialog') ? 28 : 22,
    borderWidth: isM3('dialog') ? 0 : 1,
    borderColor: C.gray,
    padding: isM3('dialog') ? 24 : 20,
  },
  alertTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  alertBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
  alertBtns: { gap: 10, marginTop: 20 },
  alertBtn: { borderRadius: SQ, paddingVertical: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  alertBtnText: { color: C.text, fontWeight: '700', fontSize: 15 },
  // M3 dialógus: szöveges gombok jobbra, 40 dp magas pirula alakú hullámmal
  alertBtnsM3: { justifyContent: 'flex-end', gap: 8, marginTop: 24 },
  alertBtnM3: { minHeight: 40, paddingHorizontal: 12, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  alertBtnTextM3: { color: C.accent, fontWeight: '500', fontSize: 14, letterSpacing: 0.1 },
}));