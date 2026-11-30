/** Vantage Dating brand — Capacitor/web logo theme (purple → magenta → coral). */
export const colors = {
  /** Soft lilac wash — not cream / not flat gray */
  bg: '#F5F2F8',
  bgMuted: '#EDE7F3',
  card: '#FFFFFF',
  text: '#1A1224',
  muted: '#6B6280',
  border: '#E4DCEB',
  /** Logo purple */
  brand: '#5A2D8A',
  brandMid: '#B5458F',
  brandCoral: '#E97672',
  brandDark: '#3D1D5C',
  brandSoft: '#F3EEF8',
  /** Capacitor mobile header */
  header: '#0B1220',
  headerText: '#FFFFFF',
  headerMuted: 'rgba(255,255,255,0.72)',
  /** AI companion accents */
  ai: '#6D28D9',
  aiBg: '#EDE9FE',
  online: '#22C55E',
  offline: '#9CA3AF',
  danger: '#B91C1C',
  white: '#FFFFFF',
};

export const brandGradient = {
  colors: [colors.brand, colors.brandMid, colors.brandCoral] as const,
  start: { x: 0, y: 0 },
  end: { x: 1, y: 0 },
};

export const radii = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
};

export const spacing = {
  screen: 20,
  card: 16,
};

/** Shared stack / tab chrome matching Capacitor dark header. */
export const navTheme = {
  headerStyle: { backgroundColor: colors.header },
  headerTitleStyle: { fontWeight: '700' as const, color: colors.headerText, fontSize: 17 },
  headerTintColor: colors.headerText,
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
  tabBarActiveTintColor: colors.brand,
  tabBarInactiveTintColor: colors.muted,
  tabBarStyle: {
    backgroundColor: colors.card,
    borderTopColor: colors.border,
    height: 58,
    paddingBottom: 6,
    paddingTop: 4,
  },
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600' as const },
};

/** Build tab bar style with device safe-area + compact phones. */
export function tabBarStyleFor(bottomInset: number, compact?: boolean) {
  const padBottom = Math.max(bottomInset, compact ? 4 : 6);
  return {
    ...navTheme.tabBarStyle,
    height: (compact ? 50 : 52) + padBottom,
    paddingBottom: padBottom,
    paddingTop: compact ? 2 : 4,
  };
}
