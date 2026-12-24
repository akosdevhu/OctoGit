import React from 'react';
import { View, Text, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MdEditor, MdDockProvider, MdDockBar } from './editor/MdEditor';
import { SheetGrab, useSheetDrag } from './SheetGrab';
import { Btn } from './ui/Btn';
import { KeyboardLift, SheetBackdrop, SheetModal, SheetScroll, SheetSurface } from './ui/SheetSurface';
import { T2, tr, useLang } from '../i18n/index';
import { sharedStyles } from '../styles/shared';
import { C, SQ } from '../theme/colors';
import { ic } from '../theme/icons';
import { isM3, themedStyles } from '../theme/theme';

// Új üzenőfal-bejegyzés írása vagy meglévő szerkesztése lapon (sheet).
export function BoardComposeSheet({ visible, editing, title, ed, ctx, onTitle, attaching, onAttach, busy, error, onSubmit, onClose }) {
  useLang();
  const drag = useSheetDrag(onClose, visible);
  // Material 3: a lapon levő gombok ugyanazt a kontúrt kapják, mint a szűrő chipek (a témarendszer a stílusokból kiveszi a vékony kereteket, ezért inline).
  const outlined = isM3('btn') && { backgroundColor: 'transparent', borderWidth: 1, borderColor: C.mdBorder };
  return (
    <SheetModal visible={visible} onClose={onClose} drag={drag}>
      <KeyboardLift>
        <SheetBackdrop onPress={onClose} />
        <SheetSurface style={{ transform: [{ translateY: drag.y }] }} {...drag.pan.panHandlers}>
          <SheetGrab drag={drag} />
          <Text style={[sharedStyles.sheetTitle, { marginTop: 0 }]}>{editing ? T2('Bejegyzés szerkesztése', 'Edit post') : T2('Új bejegyzés', 'New post')}</Text>
          <MdDockProvider>
          <MdDockBar inset={0} />
          <SheetScroll chrome={252} keyboardShouldPersistTaps="handled">
            <Text style={sharedStyles.filterLabel}>{T2('Cím', 'Title')}</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={onTitle}
              placeholder={T2('Mi az újdonság?', "What's new?")}
              placeholderTextColor={C.dim}
              editable={!busy}
              selectionColor={C.soft}
              autoCorrect={false}
            />
            <Text style={sharedStyles.filterLabel}>{T2('Szöveg', 'Text')}</Text>
            <MdEditor ed={ed} ctx={ctx} minHeight={130} placeholder="Markdown is használható" />
            <View style={styles.attachRow}>
              <Btn style={[styles.attachBtn, outlined, (attaching || busy) && { opacity: 0.5 }]} onPress={() => onAttach(true)} disabled={attaching || busy}>
                <Ionicons name="image-outline" size={18} color={ic('image-outline')} />
                <Text style={styles.attachText}>{T2('Kép', 'Image')}</Text>
              </Btn>
              <Btn style={[styles.attachBtn, outlined, (attaching || busy) && { opacity: 0.5 }]} onPress={() => onAttach(false)} disabled={attaching || busy}>
                <Ionicons name="attach-outline" size={18} color={ic('attach-outline')} />
                <Text style={styles.attachText}>{T2('Fájl', 'File')}</Text>
              </Btn>
              {attaching && <ActivityIndicator size="small" color={C.muted} />}
            </View>
            {!!error && <Text style={sharedStyles.formError}>{tr(error)}</Text>}
          </SheetScroll>
          </MdDockProvider>
          <Btn style={[sharedStyles.primaryBtn, { marginTop: 14 }]} onPress={onSubmit} disabled={busy}>
            {busy ? <ActivityIndicator size="small" color={C.soft} /> : <Text style={sharedStyles.primaryBtnText}>{editing ? T2('Mentés', 'Save') : T2('Közzététel', 'Publish')}</Text>}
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
  attachRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  attachBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.gray, borderRadius: SQ, paddingHorizontal: 12, height: 38 },
  attachText: { color: C.text, fontSize: 14, fontWeight: '600' },
}));
