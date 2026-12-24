import React from 'react';
import { View, Text, StatusBar, Platform, Animated, KeyboardAvoidingView } from 'react-native';
import { AppModal as Modal } from './glass/GlassLayer';
import { Ionicons } from '@expo/vector-icons';
import { PullScroll } from './PullScroll';
import { useSheetDrag } from './SheetGrab';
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

export function SetShell({ visible = true, title, onClose, right, children, grow, onRefresh }) {
  const drag = useSheetDrag(onClose, visible);
  const custom = Platform.OS !== 'ios';
  const content = (
      <KeyboardAvoidingView
        style={sharedStyles.setScreen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Wallpaper />
        {custom && (
          <View pointerEvents="box-none" style={[styles.grabberWrap, { top: (StatusBar.currentHeight || 24) - 9 }]}>
            <View {...drag.grab.panHandlers} style={{ width: 140, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <View style={styles.grabber} />
            </View>
          </View>
        )}
        <View
          style={[sharedStyles.setTop, Platform.OS === 'android' && { paddingTop: (StatusBar.currentHeight || 24) + 8 }]}
          {...(custom ? drag.pan.panHandlers : {})}
        >
          <View style={[sharedStyles.setTopBtn, { minWidth: 92 }]}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
          </View>
          <Text style={sharedStyles.setTopTitle} numberOfLines={1}>{title}</Text>
          {right || <View style={[sharedStyles.setTopBtn, { minWidth: 92 }]} />}
        </View>

        <PullScroll
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
          onRefresh={onRefresh}
          chipInset={16}
          contentContainerStyle={grow ? { flexGrow: 1, paddingBottom: 48 } : { paddingBottom: 60 }}
        >
          {children}
        </PullScroll>
      </KeyboardAvoidingView>
  );
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : undefined}
      transparent={custom}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {custom ? <Animated.View style={{ flex: 1, transform: [{ translateY: drag.y }] }}>{content}</Animated.View> : content}
    </Modal>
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
  grabberWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 5 },
  grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: C.grayHi },
  sheetOverline: { color: C.muted, fontSize: 14, flex: 1, marginLeft: 8 },
  sheetBody: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 8 },
}));