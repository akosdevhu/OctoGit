import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../../components/ui/Btn';
import { MiniMd } from '../../markdown/renderBlocks';
import { optionLabel } from '../../services/issueTemplates';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { CLASSIC_SQ, themedStyles } from '../../theme/theme';
import { ListInput } from '../../components/editor/ListInput';
import { AttachButtons } from '../../components/editor/AttachButtons';
import { ic } from '../../theme/icons';

// A GitHub issue-űrlap (.yml) mezői.
export function IssueFormFields({ fields, values, onChange, ctx, target, onAttach, onBusy }) {
  return fields.map((f, i) => {
    const a = f.attributes;
    if (f.type === 'markdown') return <MiniMd key={i} text={a.value} ctx={ctx} />;
    const v = values[i];
    const required = !!(f.validations && f.validations.required);

    let input;
    if (f.type === 'checkboxes') {
      input = (a.options || []).map((o, j) => (
        <Btn key={j} style={styles.check} onPress={() => onChange(i, v.map((x, k) => (k === j ? !x : x)))}>
          <Ionicons name={v[j] ? 'checkbox' : 'square-outline'} size={20} color={v[j] ? C.green : C.muted} />
          <Text style={styles.checkText}>
            {optionLabel(o)}
            {o && o.required ? <Text style={{ color: C.red }}> *</Text> : null}
          </Text>
        </Btn>
      ));
    } else if (f.type === 'dropdown') {
      input = (
        <View style={sharedStyles.cmpChips}>
          {(a.options || []).map((o, j) => {
            const on = v.includes(o);
            const next = on ? v.filter((x) => x !== o) : a.multiple ? [...v, o] : [o];
            return (
              <Btn key={j} style={[sharedStyles.seg, { borderRadius: CLASSIC_SQ }, on && sharedStyles.segOn]} onPress={() => onChange(i, next)}>
                <Text style={sharedStyles.segText}>{optionLabel(o)}</Text>
              </Btn>
            );
          })}
        </View>
      );
    } else if (f.type === 'upload') {
      input = (
        <View>
          {v.map((file, j) => (
            <View key={file.url} style={styles.file}>
              <Ionicons name="document-attach-outline" size={18} color={ic('document-attach-outline')} />
              <Text style={styles.checkText} numberOfLines={1}>{file.name}</Text>
              <Btn style={sharedStyles.miniBtn} onPress={() => onChange(i, v.filter((_, k) => k !== j))}>
                <Ionicons name="trash-outline" size={16} color={ic('trash-outline')} />
              </Btn>
            </View>
          ))}
          <AttachButtons target={target} onBusy={onBusy} accept={f.validations && f.validations.accept} onAdd={(file) => onAttach(i, file)} />
        </View>
      );
    } else {
      const multi = f.type !== 'input';
      input = (
        <ListInput
          style={[sharedStyles.commitInput, multi && styles.area]}
          value={v}
          onChangeText={(t) => onChange(i, t)}
          placeholder={a.placeholder ? String(a.placeholder).trim() : ''}
          placeholderTextColor={C.dim}
          multiline={multi}
        />
      );
      // Mint a GitHubon: a szövegdobozhoz is lehet csatolni, kivéve ha kódblokként jelenik meg (`render`).
      if (f.type === 'textarea' && !a.render) {
        input = (
          <View>
            {input}
            <AttachButtons target={target} onBusy={onBusy} onAdd={(file) => onAttach(i, file)} />
          </View>
        );
      }
    }

    return (
      <View key={i} style={styles.field}>
        <Text style={styles.label}>
          {a.label}
          {required ? <Text style={{ color: C.red }}> *</Text> : null}
        </Text>
        {!!a.description && <Text style={sharedStyles.cmpHint}>{a.description}</Text>}
        {input}
      </View>
    );
  });
}

const styles = themedStyles(() => ({
  field: { marginTop: 14 },
  label: { color: C.text, fontSize: 14.5, fontWeight: '700', marginBottom: 4 },
  area: { minHeight: 110, textAlignVertical: 'top' },
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  checkText: { color: C.text, fontSize: 14, flex: 1 },
}));