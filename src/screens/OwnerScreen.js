import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, ActivityIndicator, Linking } from 'react-native';
import { SlideModal, withSlide } from '../components/PageModal';
import { Ionicons } from '@expo/vector-icons';
import { RepoCard } from '../components/RepoCard';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { AText } from '../i18n/hooks';
import { tr } from '../i18n/index';
import { lazyScreen } from '../utils/lazyScreen';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { errText } from '../utils/errors';
import { fmt, fmtDate } from '../utils/format';
import { openExternal } from '../utils/links';
import { themedStyles } from '../theme/theme';
import { NetImage } from '../components/ui/NetImage';
import { GhHost } from '../navigation/ghNav';
import { Wallpaper } from '../components/Wallpaper';
import { GlassCard } from '../components/glass/GlassCard';
import { BounceScroll } from '../components/glass/BounceScroll';

const RepoScreen = lazyScreen(() => require('./RepoScreen').RepoScreen);
const ProfileListScreen = lazyScreen(() => require('./ProfileListScreen').ProfileListScreen);

function OwnerScreenBase({ login, token, starredSet, onToggleStar, onClose }) {
  const [user, setUser] = useState(null);
  const [repos, setRepos] = useState([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [statList, setStatList] = useState(null); // 'repos' | 'followers' | 'following'
  const alive = useRef(true);
  const PER = 30;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (u, p) => {
      const base =
        u.type === 'Organization'
          ? `/orgs/${encodeURIComponent(u.login)}/repos?type=public`
          : `/users/${encodeURIComponent(u.login)}/repos?type=owner`;
      const d = await ghGet(`${base}&sort=pushed&per_page=${PER}&page=${p}`, token);
      return Array.isArray(d) ? d : [];
    },
    [token]
  );

  useEffect(() => {
    let ok = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const u = await ghGet(`/users/${encodeURIComponent(login)}`, token);
        if (!ok) return;
        setUser(u);
        const list = await fetchPage(u, 1);
        if (!ok) return;
        setRepos(list);
        setPage(1);
        setMore(list.length === PER);
      } catch (e) {
        if (ok) setError(errText(e));
      } finally {
        if (ok) setLoading(false);
      }
    })();
    return () => {
      ok = false;
    };
  }, [login, token, fetchPage]);

  const loadMore = async () => {
    if (!user || loadingMore) return;
    setLoadingMore(true);
    try {
      const list = await fetchPage(user, page + 1);
      if (!alive.current) return;
      setRepos((r) => r.concat(list));
      setPage(page + 1);
      setMore(list.length === PER);
    } catch (e) {
      if (alive.current) setError(errText(e));
    } finally {
      if (alive.current) setLoadingMore(false);
    }
  };

  const toRepo = (r) => ({
    id: String(r.id),
    owner: (r.owner && r.owner.login) || login,
    name: r.name,
    desc: r.description || '',
    lang: r.language || '–',
    stars: r.stargazers_count || 0,
    forks: r.forks_count || 0,
    updated: fmtDate(r.pushed_at || r.updated_at),
    isPrivate: !!r.private,
    url: r.html_url,
  });

  const profileUrl = (user && user.html_url) || `https://github.com/${login}`;
  const site = user && user.blog ? (/^https?:\/\//i.test(user.blog) ? user.blog : `https://${user.blog}`) : '';

  return (
    <SlideModal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <GhHost self={login}>
      <View style={sharedStyles.repoWrap}>
        <Wallpaper />
        <View style={sharedStyles.repoHead}>
          <Btn style={sharedStyles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.repoOver} numberOfLines={1}>
              {user && user.type === 'Organization' ? tr('Szervezet') : 'GitHub'}
            </Text>
            <Text style={sharedStyles.repoTitle} numberOfLines={1}>{login}</Text>
          </View>
          <Btn style={sharedStyles.roundBtn} onPress={() => openExternal(profileUrl)}>
            <Ionicons name="open-outline" size={19} color={ic('open-outline')} />
          </Btn>
        </View>

        <BounceScroll contentContainerStyle={sharedStyles.repoBody} showsVerticalScrollIndicator={false}>
          {loading && <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />}
          {!!error && <EmptyText>{error}</EmptyText>}

          {!!user && (
            <View>
              <View style={sharedStyles.profileHead}>
                <View style={sharedStyles.bigAvatar}>
                  {user.avatar_url ? (
                    <NetImage uri={user.avatar_url} size={96} style={sharedStyles.bigAvatarImg} />
                  ) : (
                    <Text style={sharedStyles.bigAvatarText}>{String(login)[0].toUpperCase()}</Text>
                  )}
                </View>
                <Text style={sharedStyles.profileName}>{user.name || user.login}</Text>
                <Text style={sharedStyles.profileLogin}>@{user.login}</Text>
                {!!user.bio && <AText style={styles.ownerBio}>{user.bio}</AText>}
                {!!user.company && (
                  <View style={styles.ownerMetaRow}>
                    <Ionicons name="business-outline" size={14} color={ic('business-outline')} />
                    <Text style={styles.ownerMetaText}>{user.company}</Text>
                  </View>
                )}
                {!!user.location && (
                  <View style={styles.ownerMetaRow}>
                    <Ionicons name="location-outline" size={14} color={ic('location-outline')} />
                    <Text style={styles.ownerMetaText}>{user.location}</Text>
                  </View>
                )}
                {!!site && (
                  <Btn style={styles.ownerMetaRow} onPress={() => Linking.openURL(site).catch(() => {})}>
                    <Ionicons name="link-outline" size={14} color={ic('link-outline')} />
                    <Text style={[styles.ownerMetaText, { color: C.blue }]} numberOfLines={1}>{user.blog}</Text>
                  </Btn>
                )}
              </View>

              <View style={sharedStyles.statBoxes}>
                {[
                  { n: fmt(user.public_repos || 0), l: 'Repó', k: 'repos' },
                  { n: fmt(user.followers || 0), l: 'Követő', k: 'followers' },
                  ...(user.type === 'Organization' ? [] : [{ n: fmt(user.following || 0), l: 'Követett', k: 'following' }]),
                ].map((st) => (
                  <GlassCard as={Btn} key={st.l} style={sharedStyles.statBox} activeOpacity={0.6} onPress={() => setStatList(st.k)}>
                    <Text style={sharedStyles.statNum}>{st.n}</Text>
                    <Text style={sharedStyles.statLabel}>{tr(st.l)}</Text>
                  </GlassCard>
                ))}
              </View>

              <View style={sharedStyles.sectionHead}>
                <Text style={sharedStyles.sectionTitle}>{tr('Repók')}</Text>
              </View>
              {repos.length === 0 && !loading && !error && <EmptyText>Nincs még publikus repó.</EmptyText>}
              {repos.map((r) => (
                <RepoCard key={r.id} repo={toRepo(r)} onPress={(rp) => setOpen(rp)} />
              ))}
              {more && (
                <Btn style={styles.secondaryBtn} onPress={loadMore}>
                  {loadingMore ? (
                    <ActivityIndicator size="small" color={C.muted} />
                  ) : (
                    <Text style={styles.secondaryBtnText}>{tr('Több betöltése')}</Text>
                  )}
                </Btn>
              )}
            </View>
          )}
        </BounceScroll>
      </View>
      {!!statList && !!user && <ProfileListScreen kind={statList} user={user} onClose={() => setStatList(null)} />}
      {!!open && (
        <RepoScreen
          repo={open}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          fromOwner={login}
          onClose={() => setOpen(null)}
        />
      )}
      </GhHost>
    </SlideModal>
  );
}

const styles = themedStyles(() => ({
  ownerBio: { color: C.soft, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 10, paddingHorizontal: 12 },
  ownerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  ownerMetaText: { color: C.muted, fontSize: 13, flexShrink: 1 },
  secondaryBtn: { padding: 14, alignItems: 'center', marginTop: 4 },
  secondaryBtnText: { color: C.muted, fontSize: 14 },
}));

export const OwnerScreen = withSlide(OwnerScreenBase);
