import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from 'react';

export const MobileListingContext = createContext<Dispatch<
  SetStateAction<number>
> | null>(null);

export type MobileHeader = { title: string; onBack?: () => void };
export const MobileHeaderContext = createContext<Dispatch<
  SetStateAction<MobileHeader | null>
> | null>(null);

export function useMobileHeader(title: string | null, onBack?: () => void) {
  const setHeader = useContext(MobileHeaderContext);
  const back = useRef(onBack);
  const hasBack = Boolean(onBack);
  useLayoutEffect(() => {
    back.current = onBack;
  });
  useLayoutEffect(() => {
    if (!title || !setHeader) return;
    setHeader({ title, onBack: hasBack ? () => back.current?.() : undefined });
    return () => setHeader(null);
  }, [title, hasBack, setHeader]);
}

// The shell owns the surface; mounted mobile lists identify when it is needed.
export function useMobileListing(active: boolean) {
  const setListings = useContext(MobileListingContext);
  useLayoutEffect(() => {
    if (!active || !setListings) return;
    setListings((count) => count + 1);
    return () => setListings((count) => count - 1);
  }, [active, setListings]);
}
