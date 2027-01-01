import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, ActivityIndicator, Platform, StatusBar } from 'react-native';
import { SlideModal, withSlide } from '../../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { Btn } from '../../components/ui/Btn';
import { AText } from '../../i18n/hooks';
import { tr } from '../../i18n/index';
import { ThreadScreen } from './ThreadScreen';
import { ghGet } from '../../services/githubApi';
import { sharedStyles } from '../../styles/shared';
import { C } from '../../theme/colors';
import { ic } from '../../theme/icons';
import { errText } from '../../utils/errors';
import { agoStr } from '../../utils/format';
import { isDemoRepo } from '../../services/demo/demoData';
import { useGhLinks } from '../../navigation/ghLinks';
import { makeGo } from '../../navigation/ghNav';
import { Wallpaper } from '../../components/Wallpaper';
import { GlassTop, HeadBtn, glassTopHeight, liquidHead, useBackdropName } from '../../components/glass/GlassTop';
import { ListBackdrop } from '../../components/glass/ListBackdrop';
import { GlassCard } from '../../components/glass/GlassCard';
import { BounceScroll } from '../../components/glass/BounceScroll';

function ThreadListBase({ owner, name, token, kind, onClose, onNew }) {
  const isPr = kind === 'pr';
  // Liquid Glass módban nincs fejlécsáv: a tartalom a lebegő üvegelemek mögött görög.
  const liquid = liquidHead();
  const backdrop = useBackdropName();
  const headTop = Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 52;
  const headInset = liquid ? glassTopHeight(headTop) : 0;
  const [state, setState] = useState('open');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(null);
  const nav = useGhLinks();
  const go = useMemo(() => makeGo(nav.open), [nav.open]);
  const seq = useRef(0);

  const load = useCallback(
    async (st, p) => {
      const id = ++seq.current;
      setLoading(true);
      setErr('');
      try {
        const q = encodeURIComponent(`repo:${owner}/${name} is:${isPr ? 'pr' : 'issue'} is:${st}`);
        const d = await ghGet(`/search/issues?q=${q}&sort=created&order=desc&per_page=30&page=${p}`, token);
        if (id !== seq.current) return;
        setTotal(d.total_count || 0);
        setItems((prev) => (p === 1 ? d.items || [] : prev.concat(d.items || [])));
        setPage(p);
      } catch (e) {
        if (id === seq.current) setErr(errText(e));
      } finally {
        if (id === seq.current) setLoading(false);
      }
    },
    [owner, name, token, isPr]
  );

  useEffect(() => {
    load(state, 1);
  }, [state, load]);

  const headText = isPr ? 'Pull requests' : 'Issues';
  const overPath = (
    <>
        <Text onPress={go.user(owner)}>{owner}</Text>
        /
        <Text onPress={go.repo(owner, name)}>{name}</Text>
    </>
  );
  const headRight = (
    <>
          {(!!token || (!isPr && isDemoRepo(owner, name))) && (
            <HeadBtn style={sharedStyles.roundBtn} onPress={onNew}>
              <Ionicons name="add" size={22} color={ic('add')} />
            </HeadBtn>
          )}
    </>
  );

  return (
    <SlideModal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[sharedStyles.repoWrap, liquid && { paddingTop: 0 }]}>
        <Wallpaper />
        {!liquid && (
          <View style={sharedStyles.repoHead}>
            <Btn style={sharedStyles.roundBtn} onPress={onClose}>
              <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
            </Btn>
            <View style={{ flex: 1 }}>
              <Text style={sharedStyles.repoOver} numberOfLines={1}>
                {overPath}
              </Text>
              <Text style={sharedStyles.repoTitle} numberOfLines={1}>{headText}</Text>
            </View>
            {headRight}
          </View>
        )}
        <ListBackdrop name={backdrop}>
        <BounceScroll contentContainerStyle={[sharedStyles.repoBody, liquid && { paddingTop: headInset }]} showsVerticalScrollIndicator={false}>
          <View style={sharedStyles.segRow}>
            <Btn style={[sharedStyles.seg, state === 'open' && sharedStyles.segOn]} onPress={() => setState('open')}>
              <Text style={sharedStyles.segText}>{tr('Nyitott')}</Text>
            </Btn>
            <Btn style={[sharedStyles.seg, state === 'closed' && sharedStyles.segOn]} onPress={() => setState('closed')}>
              <Text style={sharedStyles.segText}>{tr(isPr ? 'Lezárt / egyesített' : 'Lezárt')}</Text>
            </Btn>
          </View>
          {!!err && <Text style={sharedStyles.errorBanner}>{tr(err)}</Text>}
          {items.map((it) => {
            const merged = !!(it.pull_request && it.pull_request.merged_at);
            const s = isPr
              ? merged
                ? { icon: 'git-merge-outline', color: C.purple }
                : it.state === 'closed'
                ? { icon: 'git-pull-request-outline', color: C.red }
                : { icon: 'git-pull-request-outline', color: it.draft ? '#8a8a8a' : C.green }
              : it.state === 'closed'
              ? { icon: 'checkmark-circle-outline', color: C.purple }
              : { icon: 'alert-circle-outline', color: C.green };
            return (
              <GlassCard as={Btn} key={it.id} style={sharedStyles.card} onPress={() => setOpen(it.number)}>
                <View style={sharedStyles.cardIcon}>
                  <Ionicons name={s.icon} size={18} color={s.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <AText style={sharedStyles.cardTitle} numberOfLines={2}>{it.title}</AText>
                  <View style={sharedStyles.metaRow}>
                    <Text style={sharedStyles.metaText}>
                      {`#${it.number}  ·  `}
                      <Text onPress={go.user(it.user && it.user.login)}>{(it.user && it.user.login) || 'ghost'}</Text>
                      {`  ·  ${tr(agoStr(it.created_at))}`}
                    </Text>
                    {it.comments > 0 && (
                      <View style={sharedStyles.metaItem}>
                        <Ionicons name="chatbubble-outline" size={12} color={C.muted} />
                        <Text style={sharedStyles.metaText}>{it.comments}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </GlassCard>
            );
          })}
          {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!loading && !err && items.length === 0 && <Text style={sharedStyles.repoNote}>{tr('Nincs itt semmi.')}</Text>}
          {!loading && items.length < total && (
            <Btn style={sharedStyles.primaryBtn} onPress={() => load(state, page + 1)}>
              <Text style={sharedStyles.primaryBtnText}>{tr('Továbbiak betöltése')}</Text>
            </Btn>
          )}
        </BounceScroll>
        </ListBackdrop>
        {liquid && <GlassTop source={backdrop} top={headTop} over={overPath} title={headText} onBack={onClose} right={headRight} />}
        {!!open && (
          <ThreadScreen
            target={{ owner, name, number: open }}
            token={token}
            onClose={() => setOpen(null)}
            onChanged={() => load(state, 1)}
          />
        )}
        {nav.layer}
      </View>
    </SlideModal>
  );
}

export const ThreadList = withSlide(ThreadListBase);
