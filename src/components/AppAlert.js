import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, Alert } from 'react-native';
import { Btn } from './ui/Btn';
import { C, GLASS, SQ } from '../theme/colors';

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
  const buttons = cfg ? cfg.buttons : [];
  const cancelBtn = buttons.find((b) => b.style === 'cancel');
  const row = buttons.length === 2;
  return (
    <Modal visible={!!cfg} transparent animationType="fade" statusBarTranslucent onRequestClose={() => cfg && close(cancelBtn)}>
      <View style={styles.alertBack}>
        <View style={styles.alertCard}>
          {!!cfg && !!cfg.title && <Text style={styles.alertTitle}>{cfg.title}</Text>}
          {!!cfg && !!cfg.message && <Text style={styles.alertBody}>{cfg.message}</Text>}
          <View style={[styles.alertBtns, row && { flexDirection: 'row' }]}>
            {buttons.map((b, i) => {
              const cancel = b.style === 'cancel';
              const destructive = b.style === 'destructive';
              return (
                <Btn
                  key={i}
                  style={[
                    styles.alertBtn,
                    row && { flex: 1 },
                    { backgroundColor: destructive ? '#da3633' : cancel ? C.gray : C.btn },
                    !cancel && !destructive && GLASS,
                  ]}
                  onPress={() => close(b)}
                >
                  <Text style={[styles.alertBtnText, destructive && { color: '#fff' }]}>{b.text}</Text>
                </Btn>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  alertBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  alertCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: C.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.gray,
    padding: 20,
  },
  alertTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  alertBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
  alertBtns: { gap: 10, marginTop: 20 },
  alertBtn: { borderRadius: SQ, paddingVertical: 13, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  alertBtnText: { color: C.text, fontWeight: '700', fontSize: 15 },
});
