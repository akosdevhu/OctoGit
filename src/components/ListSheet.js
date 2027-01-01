import React from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SetGroup, SetShell } from './SettingsParts';
import { Btn } from './ui/Btn';
import { EmptyText } from './ui/EmptyText';
import { tr } from '../i18n/index';
import { useGhLinks } from '../navigation/ghLinks';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';

// children: a lap fölé nyíló további oldal (pl. commit részletei).
export function ListSheet({ data, onClose, children, page }) {
  const gh = useGhLinks();
  if (!data) return null;
  return (
    <SetShell page={page} title={tr(data.title)} onClose={onClose} grow={!data.loading && data.items.length > 0}>
      {gh.layer}
      {children}
      {data.loading ? (
        <ActivityIndicator color={C.muted} style={{ marginVertical: 28 }} />
      ) : data.items.length === 0 ? (
        <EmptyText>{tr(data.empty || 'Nincs itt semmi.')}</EmptyText>
      ) : (
        <>
        <View style={{ flex: 1 }} />
        <SetGroup>
          {data.items.map((it) => (
            <Btn
              key={it.id}
              style={sharedStyles.setRow}
              activeOpacity={0.6}
              onPress={() => {
                if (it.onPress) it.onPress();
                else if (it.url) gh.open(it.url).catch(() => {});
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={sharedStyles.listRowTitle} numberOfLines={1}>{tr(it.title)}</Text>
                {!!it.sub && <Text style={sharedStyles.listRowSub} numberOfLines={1}>{tr(it.sub)}</Text>}
              </View>
              <Ionicons
                name={it.selected ? 'checkmark' : 'chevron-forward'}
                size={18}
                color={it.selected ? C.green : C.muted}
              />
            </Btn>
          ))}
        </SetGroup>
        </>
      )}
    </SetShell>
  );
}
