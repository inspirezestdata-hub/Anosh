export type ThemeMode = 'light' | 'dark';

export const FONTS = {
  displaySemi: 'PlusJakartaSans_600SemiBold',
  displayBold: 'PlusJakartaSans_700Bold',
  displayExtra: 'PlusJakartaSans_800ExtraBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export interface AnoshPalette {
  mode: ThemeMode;
  canvas: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceBlueTint: string;
  surfaceRedTint: string;
  border: string;
  borderStrong: string;
  borderRed: string;
  primary: string;
  primaryDark: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimaryFixed: string;
  skyBlue: string;
  cyanSoft: string;
  cyanLight: string;
  onCyan: string;
  deepNavy: string;
  accentRed: string;
  accentRedPressed: string;
  accentRedSoft: string;
  success: string;
  successSoft: string;
  successBorder: string;
  danger: string;
  dangerSoft: string;
  onDangerSoft: string;
  dangerBorder: string;
  star: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  textOnPrimary: string;
  textOnRed: string;
  tabBarBg: string;
  tabBarBorder: string;
  scrim: string;
  white: string;
}

/**
 * Anosh Design System tokens:
 * Bold Crimson Red primary (#D62839 / #A61B2B) paired with Crisp Azure Blue
 * secondary accents (#0284C7 / #38BDF8) over clean light-ice and midnight-slate surfaces.
 */
export const LIGHT_PALETTE: AnoshPalette = {
  mode: 'light',
  canvas: '#FAFAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#F1F4F9',
  surfaceBlueTint: '#EFF6FF',
  surfaceRedTint: '#FEE2E2',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  borderRed: '#FCA5A5',
  primary: '#D62839',
  primaryDark: '#A61B2B',
  primaryPressed: '#8F1422',
  primarySoft: '#FFE4E6',
  onPrimaryFixed: '#3F0710',
  skyBlue: '#0284C7',
  cyanSoft: '#38BDF8',
  cyanLight: '#E0F2FE',
  onCyan: '#075985',
  deepNavy: '#0F172A',
  accentRed: '#D62839',
  accentRedPressed: '#8F1422',
  accentRedSoft: '#FFE4E6',
  success: '#0284C7',
  successSoft: '#E0F2FE',
  successBorder: '#7DD3FC',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  onDangerSoft: '#991B1B',
  dangerBorder: '#FCA5A5',
  star: '#F59E0B',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textTertiary: '#64748B',
  textOnPrimary: '#FFFFFF',
  textOnRed: '#FFFFFF',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  scrim: 'rgba(15, 23, 42, 0.52)',
  white: '#FFFFFF',
};

export const DARK_PALETTE: AnoshPalette = {
  mode: 'dark',
  canvas: '#0B1120',
  surface: '#151E32',
  surfaceElevated: '#1E2A45',
  surfaceMuted: '#253352',
  surfaceBlueTint: '#172540',
  surfaceRedTint: '#4A1822',
  border: '#273552',
  borderStrong: '#394D73',
  borderRed: '#7F1D2C',
  primary: '#E63946',
  primaryDark: '#FF8FA3',
  primaryPressed: '#B91C2E',
  primarySoft: '#521824',
  onPrimaryFixed: '#FFE4E6',
  skyBlue: '#38BDF8',
  cyanSoft: '#60A5FA',
  cyanLight: '#0C4A6E',
  onCyan: '#E0F2FE',
  deepNavy: '#070B16',
  accentRed: '#E63946',
  accentRedPressed: '#B91C2E',
  accentRedSoft: '#521824',
  success: '#38BDF8',
  successSoft: '#0C4A6E',
  successBorder: '#0369A1',
  danger: '#FCA5A5',
  dangerSoft: '#7F1D1D',
  onDangerSoft: '#FEE2E2',
  dangerBorder: '#991B1B',
  star: '#FBBF24',
  textPrimary: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textTertiary: '#94A3B8',
  textOnPrimary: '#FFFFFF',
  textOnRed: '#FFFFFF',
  tabBarBg: '#151E32',
  tabBarBorder: '#273552',
  scrim: 'rgba(6, 10, 20, 0.72)',
  white: '#FFFFFF',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 999,
} as const;

export const ICON_SIZES = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 26,
  xl: 32,
} as const;

export const HIT_SLOP = {
  top: 10,
  bottom: 10,
  left: 10,
  right: 10,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.09,
    shadowRadius: 20,
    elevation: 6,
  },
  buttonBlue: {
    shadowColor: '#D62839',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 4,
  },
  buttonRed: {
    shadowColor: '#D62839',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;
