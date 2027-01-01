import { MorphIcon, OpenMenuContext } from '../../components/ui/MorphIcon';
import { MdDockProvider, MdDockBar, useMdDockOn } from '../../components/editor/MdEditor';
import { GlassTop, HeadBtn, glassTopHeight, liquidHead, useBackdropName } from '../../components/glass/GlassTop';
import { ListBackdrop } from '../../components/glass/ListBackdrop';
import React, { useState } from 'react';
import { View, Text, ScrollView, Platform, KeyboardAvoidingView, StatusBar } from 'react-native';
import { SlideModal, withSlide } from '../../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../../components/ui/Btn';
import { MONO } from '../../config/constants';
import { useTranslatedMd } from '../../i18n/hooks';
import { tr } from '../../i18n/index';
import { MiniMd } from '../../markdown/renderBlocks';
import { ASSOC, REACTIONS, useMe } from './shared';
import { ghGetAll, ghSend } from '../../services/githubApi';
import { ghDelete } from '../../services/githubWrite';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { agoStr } from '../../utils/format';
import { themedStyles } from '../../theme/theme';
import { NetImage } from '../../components/ui/NetImage';
import { useGo } from '../../navigation/ghNav';
import { Wallpaper } from '../../components/Wallpaper';
import { GlassCard } from '../../components/glass/GlassCard';
import { BounceScroll } from '../../components/glass/BounceScroll';

export function UserDot({ user, size }) {
  const s = size || 28;
  const login = (user && user.login) || '?';
  return user && user.avatar_url ? (
    <NetImage uri={user.avatar_url} size={s} style={{ width: s, height: s, borderRadius: s / 2, backgroundColor: C.gray }} />
  ) : (
    <View style={[sharedStyles.ownerAvatar, { width: s, height: s, borderRadius: s / 2, marginRight: 0 }]}>
      <Text style={sharedStyles.ownerAvatarText}>{login[0].toUpperCase()}</Text>
    </View>
  );
}

function TMd({ text, ctx }) {
  const tm = useTranslatedMd(String(text || '').slice(0, 30000));
  return (
    <View>
      {tm.busy && <Text style={styles.trNote}>{tr('Fordítás…')}</Text>}
      {tm.failed && (
        <Btn onPress={tm.retry}>
          <Text style={styles.trNote}>{tr('A fordítás nem sikerült. Érintsd meg az újrapróbáláshoz.')}{tm.err ? ` (${tm.err})` : ''}</Text>
        </Btn>
      )}
      <MiniMd text={tm.text} ctx={ctx} />
    </View>
  );
}

// Liquid Glass: nincs fejlécsáv, az űrlap a lebegő üvegkapszula és gombok mögött görög el (mint a többi oldalon).
function LiquidForm({ overline, title, onClose, children, headerRight }) {
  const backdrop = useBackdropName();
  const top = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52;
  const headH = glassTopHeight(top);
  const dockOn = useMdDockOn();
  const [dockH, setDockH] = useState(0);
  return (
    <View style={sharedStyles.setScreen}>
      <Wallpaper />
      <ListBackdrop name={backdrop}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <BounceScroll
            contentContainerStyle={[sharedStyles.repoBody, { paddingTop: headH + (dockOn ? dockH : 0) + 8 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </BounceScroll>
        </KeyboardAvoidingView>
      </ListBackdrop>
      <GlassTop
        source={backdrop}
        top={top}
        over={overline}
        title={tr(title)}
        onBack={onClose}
        backIcon="close"
        right={headerRight ? React.cloneElement(headerRight, { Button: HeadBtn }) : null}
      />
      {dockOn && (
        <View
          style={{ position: 'absolute', top: headH, left: 10, right: 10, zIndex: 4, paddingTop: 8 }}
          onLayout={(e) => setDockH(e.nativeEvent.layout.height)}
        >
          <MdDockBar inset={8} source={backdrop} />
        </View>
      )}
    </View>
  );
}

function FormShellBase(props) {
  const { overline, title, onClose, children, headerRight } = props;
  if (liquidHead()) {
    return (
      <SlideModal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
        <MdDockProvider>
          <LiquidForm {...props} />
        </MdDockProvider>
      </SlideModal>
    );
  }
  return (
    <SlideModal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={sharedStyles.repoWrap}>
        <Wallpaper />
        <View style={sharedStyles.repoHead}>
          <Btn style={sharedStyles.roundBtn} onPress={onClose}>
            <Ionicons name="close" size={21} color={ic('close')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.repoOver} numberOfLines={1}>{overline}</Text>
            <Text style={sharedStyles.repoTitle} numberOfLines={1}>{tr(title)}</Text>
          </View>
          {headerRight}
        </View>
        <MdDockProvider>
          <MdDockBar />
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <BounceScroll contentContainerStyle={sharedStyles.repoBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {children}
            </BounceScroll>
          </KeyboardAvoidingView>
        </MdDockProvider>
      </View>
    </SlideModal>
  );
}

function Reactions({ base, reactions, token, canReact }) {
  const me = useMe();
  const [counts, setCounts] = useState(() => {
    const o = {};
    REACTIONS.forEach((r) => {
      o[r.k] = (reactions && reactions[r.k]) || 0;
    });
    return o;
  });
  const [mine, setMine] = useState({});
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = async (k) => {
    if (busy || !token) return;
    setBusy(true);
    setPick(false);
    try {
      let rid = null;
      if (mine[k] === undefined || mine[k]) {
        const list = await ghGetAll(`${base}/reactions?content=${encodeURIComponent(k)}`, token, 3);
        const m = list.find((x) => x.user && x.user.login === me);
        rid = m ? m.id : null;
      }
      if (rid) {
        await ghDelete(`${base}/reactions/${rid}`, token);
        setCounts((c) => ({ ...c, [k]: Math.max(0, c[k] - 1) }));
        setMine((m) => ({ ...m, [k]: false }));
      } else {
        await ghSend('POST', `${base}/reactions`, token, { content: k });
        setCounts((c) => ({ ...c, [k]: c[k] + 1 }));
        setMine((m) => ({ ...m, [k]: true }));
      }
    } catch (e) {}
    setBusy(false);
  };

  const shown = REACTIONS.filter((r) => counts[r.k] > 0);
  if (!shown.length && !canReact) return null;
  return (
    <View style={sharedStyles.rxWrap}>
      {shown.map((r) => (
        <Btn key={r.k} style={[sharedStyles.rxPill, mine[r.k] && sharedStyles.rxPillOn]} onPress={() => toggle(r.k)}>
          <Text style={sharedStyles.rxEmoji}>{r.e}</Text>
          <Text style={sharedStyles.rxCount}>{counts[r.k]}</Text>
        </Btn>
      ))}
      {canReact && (
        <Btn style={sharedStyles.rxAdd} onPress={() => setPick(!pick)}>
          <Ionicons name="happy-outline" size={17} color={C.muted} />
        </Btn>
      )}
      {pick &&
        REACTIONS.map((r) => (
          <Btn key={`p${r.k}`} style={sharedStyles.rxPick} onPress={() => toggle(r.k)}>
            <Text style={sharedStyles.rxEmoji}>{r.e}</Text>
          </Btn>
        ))}
    </View>
  );
}

export function CommentCard({ c, issueAuthor, ctx, token, reactBase, onMenu, headline, tint, onLayout }) {
  const assoc = ASSOC[c.assoc];
  const isAuthor = !!(issueAuthor && c.user && c.user.login === issueAuthor);
  const go = useGo();
  const openUser = go.user(c.user && c.user.login);
  // A ⋯ gomb helye a képernyőn: az üvegmenü mellette nyílik.
  const dots = React.useRef(null);
  const menuOpen = React.useContext(OpenMenuContext) === c.id;
  const showMenu = () => {
    if (dots.current) dots.current.measureInWindow((x, y, w, h) => onMenu(c, { x, y, w, h }));
  };
  return (
    <GlassCard as={View} style={[styles.thCard, tint && { borderColor: tint }]} onLayout={onLayout}>
      <View style={styles.thCardHead}>
        <Btn onPress={openUser}>
          <UserDot user={c.user} size={28} />
        </Btn>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.thLogin} numberOfLines={1}>
            <Text onPress={openUser}>{(c.user && c.user.login) || 'ghost'}</Text>
            {!!headline && <Text style={styles.thHeadline}> {headline}</Text>}
          </Text>
          <Text style={styles.thMeta} numberOfLines={1}>
            {tr(agoStr(c.created_at))}
            {c.updated_at && c.created_at && c.updated_at !== c.created_at && c.kind !== 'review' ? `  ·  ${tr('szerkesztve')}` : ''}
          </Text>
        </View>
        {isAuthor && (
          <View style={styles.thTag}>
            <Text style={styles.thTagText}>{tr('Szerző')}</Text>
          </View>
        )}
        {!!assoc && !isAuthor && (
          <View style={styles.thTag}>
            <Text style={styles.thTagText}>{tr(assoc)}</Text>
          </View>
        )}
        {!!onMenu && (
          <View ref={dots} collapsable={false}>
            <Btn style={sharedStyles.miniBtn} onPress={showMenu}>
              <MorphIcon name="ellipsis-horizontal" open={menuOpen} size={16} color={C.muted} />
            </Btn>
          </View>
        )}
      </View>
      {!!c.path && (
        <View style={styles.thPath}>
          <Text style={styles.thPathText} numberOfLines={1}>{c.path}</Text>
        </View>
      )}
      {!!c.hunk && (
        <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} style={styles.thHunk}>
          <View>
            {String(c.hunk)
              .split('\n')
              .slice(-5)
              .map((l, i) => (
                <Text key={i} style={[styles.diffLine, l[0] === '+' && styles.diffAdd, l[0] === '-' && styles.diffDel, l.startsWith('@@') && styles.diffHunk]}>
                  {l || ' '}
                </Text>
              ))}
          </View>
        </ScrollView>
      )}
      <View style={styles.thBody}>
        {c.body && c.body.trim() ? <TMd text={c.body} ctx={ctx} /> : <Text style={styles.thEmpty}>{tr('Nincs leírás megadva.')}</Text>}
      </View>
      {!!reactBase && <Reactions base={reactBase} reactions={c.reactions} token={token} canReact={!!token} />}
    </GlassCard>
  );
}

export function EventRow({ icon, color, time, onPress, children }) {
  const inner = (
    <>
      <View style={[styles.evDot, { borderColor: color }]}>
        <Ionicons name={icon} size={12} color={color} />
      </View>
      <Text style={styles.evText} numberOfLines={3}>{children}</Text>
      {!!time && <Text style={styles.evTime}>{tr(time)}</Text>}
    </>
  );
  return onPress ? (
    <Btn style={styles.evRow} onPress={onPress}>{inner}</Btn>
  ) : (
    <View style={styles.evRow}>{inner}</View>
  );
}

export function PatchView({ patch }) {
  const lines = String(patch).split('\n');
  const cut = lines.length > 500;
  const shown = cut ? lines.slice(0, 500) : lines;
  return (
    <View>
      <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
        <View>
          {shown.map((l, i) => (
            <Text key={i} style={[styles.diffLine, l[0] === '+' && styles.diffAdd, l[0] === '-' && styles.diffDel, l.startsWith('@@') && styles.diffHunk]}>
              {l || ' '}
            </Text>
          ))}
        </View>
      </ScrollView>
      {cut && <Text style={sharedStyles.repoNote}>{tr('A diff eleje látszik.')}</Text>}
    </View>
  );
}

const styles = themedStyles(() => ({
  trNote: { color: C.dim, fontSize: 12, marginBottom: 8 },
  thCard: { backgroundColor: C.card, borderWidth: 1, borderColor: C.gray, borderRadius: 16, marginBottom: 12, overflow: 'hidden' },
  thCardHead: { flexDirection: 'row', alignItems: 'center', padding: 12, paddingBottom: 8 },
  thLogin: { color: C.text, fontSize: 14, fontWeight: '800' },
  thHeadline: { color: C.muted, fontSize: 13, fontWeight: '500' },
  thMeta: { color: C.muted, fontSize: 12, marginTop: 1 },
  thTag: { borderWidth: 1, borderColor: C.grayHi, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, marginRight: 8 },
  thTagText: { color: C.muted, fontSize: 11, fontWeight: '700' },
  thBody: { paddingHorizontal: 12, paddingBottom: 12 },
  thEmpty: { color: C.dim, fontSize: 13.5, fontStyle: 'italic' },
  thPath: { backgroundColor: C.gray, paddingHorizontal: 12, paddingVertical: 6 },
  thPathText: { color: C.soft, fontFamily: MONO, fontSize: 12 },
  thHunk: { backgroundColor: C.bg, marginBottom: 8 },
  evRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 4, marginBottom: 4 },
  evDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  evText: { flex: 1, color: C.soft, fontSize: 13, lineHeight: 18 },
  evTime: { color: C.dim, fontSize: 11.5 },
  diffLine: { color: C.soft, fontFamily: MONO, fontSize: 11.5, lineHeight: 16, paddingHorizontal: 8 },
  diffAdd: { backgroundColor: '#12301b', color: '#9be9a8' },
  diffDel: { backgroundColor: '#3a1518', color: '#ffb3b8' },
  diffHunk: { backgroundColor: '#0f2236', color: '#79b8ff' },
}));

export const FormShell = withSlide(FormShellBase);
