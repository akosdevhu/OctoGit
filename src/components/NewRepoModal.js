import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, ActivityIndicator } from 'react-native';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { KeyboardLift, SheetBackdrop, SheetModal, SheetScroll, SheetSurface } from './ui/SheetSurface';
import { FluidSwitch } from './ui/FluidSwitch';
import { T2, tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { themedStyles } from '../theme/theme';

export function NewRepoModal({ visible, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drag = useSheetDrag(onClose, visible);

  useEffect(() => {
    if (visible) {
      setName('');
      setDesc('');
      setIsPrivate(true);
      setBusy(false);
      setError('');
    }
  }, [visible]);

  const submit = async () => {
    const clean = name.trim().replace(/\s+/g, '-');
    if (!clean) {
      setError('Adj nevet a repónak.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await onCreate({ name: clean, description: desc.trim(), isPrivate });
    setBusy(false);
    if (!res.ok) setError(res.error);
  };

  // Alulról nyíló panel (a SheetModal csukáskor a kicsúszást is lejátssza, ezért mindig fel van csatolva).
  return (
    <SheetModal visible={visible} onClose={onClose} drag={drag}>
      <KeyboardLift>
        <SheetBackdrop onPress={onClose} />
        <SheetSurface style={{ transform: [{ translateY: drag.y }] }} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <Text style={[sharedStyles.sheetTitle, { marginTop: 0 }]}>{tr('Új repó')}</Text>
          <SheetScroll chrome={180} keyboardShouldPersistTaps="handled">
            <Text style={sharedStyles.filterLabel}>{T2('Név', 'Name')}</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(t) => {
                setName(t);
                setError('');
              }}
              placeholder={tr('Repó neve')}
              placeholderTextColor={C.dim}
              selectionColor={C.soft}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
            />
            <Text style={sharedStyles.filterLabel}>{T2('Leírás', 'Description')}</Text>
            <TextInput
              style={styles.input}
              value={desc}
              onChangeText={setDesc}
              placeholder={tr('Leírás (nem kötelező)')}
              placeholderTextColor={C.dim}
              selectionColor={C.soft}
              editable={!busy}
            />
            <View style={styles.privRow}>
              <Text style={styles.privText}>{tr('Privát repó')}</Text>
              <FluidSwitch
                value={isPrivate}
                onValueChange={setIsPrivate}
                trackColor={{ false: C.grayHi, true: C.green }}
                thumbColor={C.thumb}
              />
            </View>
            {!!error && <Text style={sharedStyles.formError}>{tr(error)}</Text>}
          </SheetScroll>
          <Btn style={[sharedStyles.primaryBtn, { marginTop: 14 }, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
            {busy ? <ActivityIndicator size="small" color={C.soft} /> : <Text style={sharedStyles.primaryBtnText}>{tr('Létrehozás')}</Text>}
          </Btn>
        </SheetSurface>
      </KeyboardLift>
    </SheetModal>
  );
}

const styles = themedStyles(() => ({
  input: {
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.gray,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.text,
    fontSize: 15,
  },
  privRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  privText: { flex: 1, color: C.text, fontSize: 15 },
}));
