import React, { useState, useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { SetField, SetGroup, SetShell } from './SettingsParts';
import { Btn } from './ui/Btn';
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

  if (!visible) return null;
  return (
    <SetShell
      title={tr('Új repó')}
      onClose={onClose}
      right={
        <Btn style={[sharedStyles.setTopBtn, { minWidth: 92, alignItems: 'flex-end' }]} onPress={submit} activeOpacity={0.6} disabled={busy}>
          {busy ? (
            <ActivityIndicator size="small" color={C.soft} />
          ) : (
            <Text style={[styles.setTopText, { fontWeight: '700' }]}>{tr('Létrehozás')}</Text>
          )}
        </Btn>
      }
    >
      <SetGroup>
        <SetField
          label={T2('Név', 'Name')}
          value={name}
          onChangeText={(t) => {
            setName(t);
            setError('');
          }}
          placeholder={tr('Repó neve')}
          autoCapitalize="none"
          editable={!busy}
        />
        <SetField
          label={T2('Leírás', 'Description')}
          value={desc}
          onChangeText={setDesc}
          placeholder={tr('Leírás (nem kötelező)')}
          editable={!busy}
        />
        <View style={sharedStyles.setRow}>
          <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr('Privát repó')}</Text>
          <FluidSwitch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{ false: C.grayHi, true: C.green }}
            thumbColor={C.thumb}
          />
        </View>
      </SetGroup>
      {!!error && <Text style={[sharedStyles.formError, { paddingHorizontal: 30, marginTop: -12, marginBottom: 16 }]}>{tr(error)}</Text>}
    </SetShell>
  );
}

const styles = themedStyles(() => ({
  setTopText: { color: C.text, fontSize: 16, fontWeight: '500' },
}));
