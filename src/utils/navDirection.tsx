import { createContext, useContext, type ReactNode } from 'react';

export type NavDirection = 'forward' | 'backward' | 'initial';

export interface NavDirectionState {
  direction: NavDirection;
  transitionId: number;
  isViewTransition: boolean;
}

const TOP_NAV_PATHS = ['/', '/labs', '/quiz', '/mistakes', '/mock', '/roadmap'] as const;
export type TopNavPath = (typeof TOP_NAV_PATHS)[number];

export function getTopNavIndex(pathname: string): number | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const idx = TOP_NAV_PATHS.indexOf(normalized as TopNavPath);
  return idx >= 0 ? idx : null;
}

export function getNavDirection(from: string, to: string): NavDirection {
  const fromIndex = getTopNavIndex(from);
  const toIndex = getTopNavIndex(to);
  if (fromIndex === null || toIndex === null || fromIndex === toIndex) return 'initial';
  return toIndex > fromIndex ? 'forward' : 'backward';
}

const NavDirectionContext = createContext<NavDirectionState>({
  direction: 'initial',
  transitionId: 0,
  isViewTransition: false,
});

export function NavDirectionProvider({
  value,
  children,
}: {
  value: NavDirectionState;
  children: ReactNode;
}) {
  return <NavDirectionContext.Provider value={value}>{children}</NavDirectionContext.Provider>;
}

export function useNavDirection(): NavDirectionState {
  return useContext(NavDirectionContext);
}
