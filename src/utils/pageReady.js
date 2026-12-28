import { createContext, useContext, useEffect, useLayoutEffect } from 'react';

export const PageReadyContext = createContext({ wait: () => {}, done: () => {} });

// Cada pagina avisa cuando ya tiene sus datos; mientras tanto se ve el circulo
export function usePageReady(ready) {
  const { wait, done } = useContext(PageReadyContext);
  useLayoutEffect(() => { wait(); }, [wait]);
  useEffect(() => { if (ready) done(); }, [ready, done]);
}
