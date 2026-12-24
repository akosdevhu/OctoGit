import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { AppModal as Modal, GlassPortal, useGlassStage } from './glass/GlassLayer';
import { LiquidPanel, PANEL_GLASS } from './glass/LiquidShine';
import { Btn } from './ui/Btn';
import { T2 } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles, partKit } from '../theme/theme';

// Az új útvonal bekérése. A megerősítő alertet a hívó (onSubmit) adja.
export function MoveDialog({ path, onClose, onSubmit }) {
  const [value, setValue] = useState(path);
  const [err, setErr] = useState('');
  const stage = useGlassStage();
  const glass = PANEL_GLASS && !!stage && partKit('dialog') === 'liquidglass';
  const fileName = path.split('/').pop();

  const submit = () => {
    let to = value.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    // Ha csak mappát ad meg ("docs/"), a fájlnév megmarad.
    if (to.endsWith('/')) to += fileName;
    if (!to || to.split('/').some((s) => !s || s === '.' || s === '..')) {
      setErr(T2('Érvénytelen útvonal.', 'Invalid path.'));
      return;
    }
    if (to === path) {
      setErr(T2('Adj meg a mostanitól eltérő útvonalat.', 'Enter a path different from the current one.'));
      return;
    }
    onSubmit(to);
  };

  const content = (
    <View style={styles.back}>
      <View style={[styles.card, glass && styles.cardGlass]}>
        {glass && <LiquidPanel r={22} />}
        <Text style={styles.title}>{T2('Fájl áthelyezése', 'Move file')}</Text>
        <Text style={styles.hint}>
          {T2(
            'Írd be az új útvonalat a repón belül. A nem létező mappa létrejön; „mappa/” végződésnél a fájlnév megmarad.',
            'Enter the new path inside the repo. Missing folders are created; ending with “folder/” keeps the file name.'
          )}
        </Text>
        <TextInput
          style={sharedStyles.commitInput}
          value={value}
          onChangeText={(t) => {
            setValue(t);
            setErr('');
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          selectionColor={C.soft}
          onSubmitEditing={submit}
        />
        {!!err && <Text style={styles.err}>{err}</Text>}
        <View style={styles.btns}>
          <Btn style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>{T2('Mégse', 'Cancel')}</Text>
          </Btn>
          <Btn style={styles.btn} onPress={submit}>
            <Text style={styles.btnText}>{T2('Áthelyezés', 'Move')}</Text>
          </Btn>
        </View>
      </View>
    </View>
  );

  if (glass) return <GlassPortal onBack={onClose}>{content}</GlassPortal>;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      {content}
    </Modal>
  );
}

const styles = themedStyles(() => ({
  // Fentre igazítva, hogy a billentyűzet ne takarja el.
  back: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', paddingHorizontal: 24, paddingTop: 110 },
  card: { width: '100%', maxWidth: 380, backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.gray, padding: 18 },
  cardGlass: { backgroundColor: 'transparent', borderWidth: 0 },
  title: { color: C.text, fontSize: 18, fontWeight: '700' },
  hint: { color: C.muted, fontSize: 12.5, lineHeight: 17, marginTop: 8, marginBottom: 12 },
  err: { color: C.red, fontSize: 13, marginBottom: 10 },
  btns: { flexDirection: 'row', gap: 10 },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12, backgroundColor: C.gray },
  btnText: { color: C.text, fontSize: 15, fontWeight: '700' },
}));
