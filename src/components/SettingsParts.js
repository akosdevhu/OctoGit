import React from 'react';
import { View, Text, StatusBar, Platform, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PullScroll } from './PullScroll';
import { PageModal } from './PageModal';
import { Btn } from './ui/Btn';
import { AText } from '../i18n/hooks';
import { T2, tr } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { openExternal } from '../utils/links';
import { themedStyles } from '../theme/theme';
import { ListInput } from './editor/ListInput';
import { Wallpaper } from './Wallpaper';
import { GlassCard } from './glass/GlassCard';
import { ListBackdrop } from './glass/ListBackdrop';
import { GlassTop, glassTopHeight, liquidHead, useBackdropName } from './glass/GlassTop';

// Mindig teljes oldalként nyílik (jobbról): nincs fogantyú, lehúzás és lekerekített sarok.
export function SetShell({ visible = true, title, onClose, right, children, grow, onRefresh }) {
  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const top = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52;
  const list = (
        <PullScroll
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
          onRefresh={onRefresh}
          chipInset={16}
          topInset={liquid ? glassTopHeight(top) : 0}
          contentContainerStyle={grow ? { flexGrow: 1, paddingBottom: 48 } : { paddingBottom: 60 }}
        >
          {children}
        </PullScroll>
  );
  const content = (close) => (
      <KeyboardAvoidingView style={sharedStyles.setScreen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Wallpaper />
        {liquid ? (
          <>
            <ListBackdrop name={backdrop}>{list}</ListBackdrop>
            <GlassTop source={backdrop} top={top} title={title} onBack={close} right={right} />
          </>
        ) : (
          <>
            <View style={[sharedStyles.setTop, { paddingTop: top }]}>
              <View style={[sharedStyles.setTopBtn, { minWidth: 92 }]}>
                <Btn style={sharedStyles.roundBtn} onPress={close}>
                  <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
                </Btn>
              </View>
              <Text style={sharedStyles.setTopTitle} numberOfLines={1}>{title}</Text>
              {right || <View style={[sharedStyles.setTopBtn, { minWidth: 92 }]} />}
            </View>
            {list}
          </>
        )}
      </KeyboardAvoidingView>
  );
  return (
    <PageModal visible={visible} onClose={onClose}>
      {content}
    </PageModal>
  );
}

export function DetailSheet({ selected, onClose }) {
  if (!selected) return null;
  return (
    <SetShell title={T2('Részletek', 'Details')} onClose={onClose}>
      <View style={sharedStyles.setGroupWrap}>
        <GlassCard as={View} style={[sharedStyles.setGroup, { padding: 16 }]}>
          <View style={sharedStyles.rowCenter}>
            <View style={sharedStyles.cardIcon}>
              <Ionicons name={selected.icon} size={18} color={ic(selected.icon)} />
            </View>
            <Text style={styles.sheetOverline} numberOfLines={1}>{selected.overline}</Text>
          </View>
          {selected.tTitle ? (
            <AText style={sharedStyles.sheetTitle}>{selected.title}</AText>
          ) : (
            <Text style={sharedStyles.sheetTitle}>{selected.title}</Text>
          )}
          {!!selected.body && <AText style={styles.sheetBody}>{selected.body}</AText>}
          <Text style={sharedStyles.sheetMeta}>{selected.meta}</Text>
        </GlassCard>
      </View>

      <SetGroup>
        <Btn style={sharedStyles.setRow} activeOpacity={0.6} onPress={() => selected.url && openExternal(selected.url)}>
          <Text style={[sharedStyles.setLabel, { flex: 1, width: undefined, color: C.text }]}>{tr('Megnyitás')}</Text>
          <Ionicons name="open-outline" size={18} color={C.muted} />
        </Btn>
      </SetGroup>
    </SetShell>
  );
}

export function SetGroup({ title, footer, children }) {
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={sharedStyles.setGroupWrap}>
      {!!title && <Text style={sharedStyles.setGroupTitle}>{title}</Text>}
      <GlassCard as={View} style={sharedStyles.setGroup}>
        {kids.map((k, i) => (
          <View key={i}>
            {i > 0 && <View style={sharedStyles.setSep} />}
            {k}
          </View>
        ))}
      </GlassCard>
      {!!footer && <Text style={sharedStyles.setFooter}>{footer}</Text>}
    </View>
  );
}

// Egységes beállítás-sor: balra a felirat, jobbra egy azonos szélességű helyen a kapcsoló vagy gomb.
export function SetControlRow({ label, extra, children }) {
  return (
    <View style={[sharedStyles.setRow, styles.ctrlRow]}>
      <View style={styles.ctrlLabel}>
        <Text style={[sharedStyles.setLabel, { width: undefined, flexShrink: 1, color: C.text }]}>{label}</Text>
        {extra}
      </View>
      <View style={styles.ctrlSlot}>{children}</View>
    </View>
  );
}

export function SetButton({ title, onPress }) {
  return (
    <Btn style={[styles.ctrlBtn, { backgroundColor: C.btn }]} activeOpacity={0.7} onPress={onPress}>
      <Text style={[styles.ctrlBtnText, { color: C.text }]} numberOfLines={1}>{title}</Text>
    </Btn>
  );
}

export function SetField({ label, value, onChangeText, placeholder, multiline, keyboardType, autoCapitalize, editable }) {
  return (
    <View style={[sharedStyles.setRow, multiline && { alignItems: 'flex-start' }]}>
      <Text style={[sharedStyles.setLabel, multiline && { paddingTop: 2 }]}>{label}</Text>
      <ListInput
        style={[sharedStyles.setInput, multiline && { minHeight: 64, textAlignVertical: 'top' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.dim}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'sentences'}
        autoCorrect={false}
        editable={editable !== false}
        selectionColor={C.soft}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  ctrlRow: { minHeight: 60 },
  ctrlLabel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctrlSlot: { width: 104, alignItems: 'flex-end', justifyContent: 'center' },
  ctrlBtn: { width: 104, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ctrlBtnText: { fontSize: 13.5, fontWeight: '700' },
  sheetOverline: { color: C.muted, fontSize: 14, flex: 1, marginLeft: 8 },
  sheetBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
}));