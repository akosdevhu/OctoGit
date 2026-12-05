import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { AppRoot } from './src/AppRoot';
import { SafeAreaLib } from './src/lib/optional';
import {
  loadDepthPref,
  loadFluidPref,
  loadLinksPref,
  saveDepthPref,
  saveFluidPref,
  saveLinksPref,
} from './src/storage/prefs';
import { InsetBridge } from './src/theme/insets';
import { applyFluidFlag, DepthContext, FluidContext } from './src/theme/motion';
import { applyLinksInApp, LinksPrefContext } from './src/utils/links';

export default function App() {
  const Provider = SafeAreaLib && SafeAreaLib.SafeAreaProvider ? SafeAreaLib.SafeAreaProvider : React.Fragment;
  const [depthOn, setDepthOn] = useState(true);
  useEffect(() => {
    let alive = true;
    loadDepthPref().then((v) => alive && setDepthOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setDepth = useCallback((v) => {
    setDepthOn(v);
    saveDepthPref(v);
  }, []);
  const depthValue = useMemo(() => ({ on: depthOn, set: setDepth }), [depthOn, setDepth]);
  const [fluidOn, setFluidOn] = useState(true);
  applyFluidFlag(fluidOn);
  useEffect(() => {
    let alive = true;
    loadFluidPref().then((v) => alive && setFluidOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setFluid = useCallback((v) => {
    applyFluidFlag(v);
    setFluidOn(v);
    saveFluidPref(v);
  }, []);
  const fluidValue = useMemo(() => ({ on: fluidOn, set: setFluid }), [fluidOn, setFluid]);
  const [linksOn, setLinksOn] = useState(true);
  applyLinksInApp(linksOn);
  useEffect(() => {
    let alive = true;
    loadLinksPref().then((v) => alive && setLinksOn(v));
    return () => {
      alive = false;
    };
  }, []);
  const setLinks = useCallback((v) => {
    setLinksOn(v);
    saveLinksPref(v);
  }, []);
  const linksValue = useMemo(() => ({ on: linksOn, set: setLinks }), [linksOn, setLinks]);
  return (
    <Provider>
      <DepthContext.Provider value={depthValue}>
        <FluidContext.Provider value={fluidValue}>
          <LinksPrefContext.Provider value={linksValue}>
            <InsetBridge>
              <AppRoot />
            </InsetBridge>
          </LinksPrefContext.Provider>
        </FluidContext.Provider>
      </DepthContext.Provider>
    </Provider>
  );
}
