import React from 'react';

// Körkörös importok (pl. Repo <-> Owner képernyő) elkerülésére: a komponens
// csak az első kirajzoláskor töltődik be, nem a modul betöltésekor.
export const lazyScreen = (load) => {
  let Comp = null;
  const Lazy = (props) => {
    Comp = Comp || load();
    return <Comp {...props} />;
  };
  return Lazy;
};
