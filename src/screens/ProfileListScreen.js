import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, FlatList, Modal, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GhAvatar } from '../components/GhAvatar';
import { RepoCard } from '../components/RepoCard';
import { Btn } from '../components/ui/Btn';
import { EmptyText } from '../components/ui/EmptyText';
import { REPOS } from '../data/mock';
import { T2, tr } from '../i18n/index';
import { GhLinkContext } from '../navigation/ghLinkContext';
import { ghGet } from '../services/githubApi';
import { sharedStyles } from '../styles/shared';
import { C } from '../theme/colors';
import { ic } from '../theme/icons';
import { themedStyles } from '../theme/theme';
import { errText } from '../utils/errors';
import { fmtDate } from '../utils/format';
import { OwnerScreen } from './OwnerScreen';
import { RepoScreen } from './RepoScreen';

const PER = 30;

// Bemutató módban (token nélkül) minta emberek.
const demoPeople = (count) =>
  ['octocat', 'mona', 'hubot', 'gaearon', 'torvalds'].slice(0, count).map((login, i) => ({ id: `demo-${i}`, login, type: 'User' }));

const toRepo = (r, login) => ({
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

// A profil statisztikáiból nyíló lista (és a repó csillagozóinak listája).
//   kind : 'repos' | 'followers' | 'following' | 'stargazers'
//   user : akinek a profilját nézzük ({ login, followers, following, type }); csillagozóknál nem kell
//   repo : csak 'stargazers' esetén: { owner, name }
//   own  : a saját profilod-e (csak ekkor látszanak a privát repók)
export function ProfileListScreen({ kind, user, repo, own, onClose }) {
  const { token, starredSet, onToggleStar } = React.useContext(GhLinkContext);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openRepo, setOpenRepo] = useState(null);
  const [openUser, setOpenUser] = useState(null);
  const page = useRef(0);
  const more = useRef(true);
  const busy = useRef(false);
  const alive = useRef(true);

  const isRepos = kind === 'repos';
  const isStars = kind === 'stargazers';
  const title =
    kind === 'repos'
      ? T2('Repók', 'Repositories')
      : kind === 'followers'
        ? T2('Követők', 'Followers')
        : isStars
          ? T2('Csillagozók', 'Stargazers')
          : T2('Követettek', 'Following');

  const loadNext = useCallback(async () => {
    if (busy.current || !more.current) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      let list;
      if (!token && (own || !isRepos)) {
        list = isRepos
          ? REPOS.filter((r) => r.scope.includes('mine'))
          : demoPeople(isStars ? 5 : kind === 'followers' ? user.followers : user.following);
        more.current = false;
      } else {
        const who = encodeURIComponent(user ? user.login : '');
        let base;
        if (isStars) base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/stargazers?`;
        else if (!isRepos) base = `/users/${who}/${kind}?`;
        // Saját profil: privát repók is. Másnál csak a nyilvánosak (a GitHub ezeken a címeken csak azokat adja).
        else if (own) base = '/user/repos?affiliation=owner&sort=pushed&';
        else if (user.type === 'Organization') base = `/orgs/${who}/repos?type=public&sort=pushed&`;
        else base = `/users/${who}/repos?type=owner&sort=pushed&`;
        const data = await ghGet(`${base}per_page=${PER}&page=${page.current + 1}`, token);
        const raw = Array.isArray(data) ? data : [];
        more.current = raw.length === PER;
        if (!isRepos) list = raw;
        // Biztonság kedvéért másnál a privátokat ki is szűrjük.
        else list = raw.filter((r) => own || !r.private).map((r) => toRepo(r, user.login));
      }
      if (!alive.current) return;
      page.current += 1;
      setItems((cur) => cur.concat(list));
    } catch (e) {
      if (alive.current) setError(errText(e));
    } finally {
      busy.current = false;
      if (alive.current) setLoading(false);
    }
  }, [token, kind, isRepos, isStars, user, repo, own]);

  useEffect(() => {
    alive.current = true;
    loadNext();
    return () => {
      alive.current = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const renderItem = ({ item }) =>
    isRepos ? (
      <RepoCard repo={item} onPress={setOpenRepo} />
    ) : (
      <Btn style={[sharedStyles.card, styles.person]} onPress={() => setOpenUser(item.login)} activeOpacity={0.8}>
        <GhAvatar uri={item.avatar_url} login={item.login} size={42} square={item.type === 'Organization'} />
        <Text style={[sharedStyles.cardTitle, styles.personName]} numberOfLines={1}>
          {item.login}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </Btn>
    );

  // Hiba esetén itt lehet újrapróbálni.
  const footer = loading ? (
    <ActivityIndicator color={C.muted} style={{ marginVertical: 24 }} />
  ) : error ? (
    <View>
      <EmptyText>{error}</EmptyText>
      <Btn style={styles.retry} onPress={loadNext}>
        <Text style={styles.retryText}>{T2('Újra', 'Retry')}</Text>
      </Btn>
    </View>
  ) : null;

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={sharedStyles.repoWrap}>
        <View style={sharedStyles.repoHead}>
          <Btn style={sharedStyles.roundBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={20} color={ic('arrow-back')} />
          </Btn>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.repoOver} numberOfLines={1}>
              {isStars ? `${repo.owner}/${repo.name}` : `@${user.login}`}
            </Text>
            <Text style={sharedStyles.repoTitle} numberOfLines={1}>
              {title}
            </Text>
          </View>
        </View>

        <FlatList
          data={items}
          keyExtractor={(it) => String(it.id)}
          renderItem={renderItem}
          contentContainerStyle={sharedStyles.repoBody}
          showsVerticalScrollIndicator={false}
          onEndReached={() => {
            if (!error && items.length > 0) loadNext();
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={footer}
          ListEmptyComponent={!loading && !error ? <EmptyText>{tr('Nincs találat.')}</EmptyText> : null}
        />
      </View>
      {!!openRepo && (
        <RepoScreen
          repo={openRepo}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOpenRepo(null)}
        />
      )}
      {!!openUser && (
        <OwnerScreen
          login={openUser}
          token={token}
          starredSet={starredSet}
          onToggleStar={onToggleStar}
          onClose={() => setOpenUser(null)}
        />
      )}
    </Modal>
  );
}

const styles = themedStyles(() => ({
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  personName: { flex: 1 },
  retry: { padding: 14, alignItems: 'center' },
  retryText: { color: C.muted, fontSize: 14 },
}));