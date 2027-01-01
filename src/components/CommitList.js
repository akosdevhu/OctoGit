import React, { useState, useEffect } from 'react';
import { ListSheet } from './ListSheet';
import { CommitDetail } from './CommitDetail';
import { T2 } from '../i18n/index';
import { ghGet } from '../services/githubApi';
import { agoStr } from '../utils/format';

const toItem = (c) => {
  const meta = c.commit || {};
  const by = (c.author && c.author.login) || (meta.author && meta.author.name) || '';
  const date = meta.author && meta.author.date;
  return {
    id: c.sha,
    title: String(meta.message || '').split('\n')[0],
    sub: [by, date && agoStr(date), String(c.sha).slice(0, 7)].filter(Boolean).join(' · '),
  };
};

// A repó alapértelmezett ágának legutóbbi 50 commitja. Koppintásra a commit részletei új oldalon nyílnak meg.
export function CommitList({ owner, name, token, onClose }) {
  const [state, setState] = useState({ loading: true, items: [], error: false });
  const [openSha, setOpenSha] = useState(null);
  useEffect(() => {
    let alive = true;
    ghGet(`/repos/${owner}/${name}/commits?per_page=50`, token)
      .then((list) => alive && setState({ loading: false, items: (Array.isArray(list) ? list : []).map(toItem), error: false }))
      .catch(() => alive && setState({ loading: false, items: [], error: true }));
    return () => {
      alive = false;
    };
  }, [owner, name, token]);
  return (
    <ListSheet
      page
      data={{
        title: 'Commits',
        loading: state.loading,
        items: state.items.map((it) => ({ ...it, onPress: () => setOpenSha(it.id) })),
        empty: state.error ? T2('Nem sikerült betölteni a commitokat.', 'Could not load commits.') : T2('Még nincs commit.', 'No commits yet.'),
      }}
      onClose={onClose}
    >
      {!!openSha && <CommitDetail owner={owner} name={name} sha={openSha} token={token} onClose={() => setOpenSha(null)} />}
    </ListSheet>
  );
}
