import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  breakpointFor,
  contentMaxWidth,
  discoverColumns,
  fontScale,
  formMaxWidth,
  heroHeight,
  isTablet,
  moderateScale,
  screenPadding,
} from '../utils/responsive';

/** Live layout tokens that update on rotation / split view / iPad. */
export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const bp = breakpointFor(width);
    const pad = screenPadding(width);
    const maxW = contentMaxWidth(width);
    const formW = formMaxWidth(width);
    const cols = discoverColumns(width);
    const gap = width < 360 ? 8 : width < 600 ? 10 : 14;
    const tablet = isTablet(width);
    // Use constrained content width so Discover cards stay proportional on iPad
    const gridWidth = Math.min(width, maxW) - pad * 2;
    const cardPhotoH = Math.round((gridWidth - gap * (cols - 1)) / cols * 1.15);

    return {
      width,
      height,
      bp,
      isTablet: tablet,
      isCompact: bp === 'xs' || bp === 'sm',
      pad,
      gap,
      maxWidth: maxW,
      formMaxWidth: formW,
      columns: cols,
      cardPhotoH: Math.max(140, Math.min(cardPhotoH, tablet ? 260 : 220)),
      heroH: heroHeight(width, height),
      insets,
      tabBarHeight: 52 + Math.max(insets.bottom, 6),
      font: {
        xs: fontScale(11, width),
        sm: fontScale(13, width),
        md: fontScale(15, width),
        lg: fontScale(18, width),
        xl: fontScale(22, width),
        title: fontScale(26, width),
        hero: fontScale(30, width),
      },
      line: {
        sm: Math.round(fontScale(13, width) * 1.4),
        md: Math.round(fontScale(15, width) * 1.45),
        lg: Math.round(fontScale(18, width) * 1.35),
        xl: Math.round(fontScale(22, width) * 1.3),
        title: Math.round(fontScale(26, width) * 1.25),
        hero: Math.round(fontScale(30, width) * 1.2),
      },
      space: (n: number) => moderateScale(n, 0.4, width),
      contentStyle: {
        width: '100%' as const,
        paddingHorizontal: pad,
      },
      formStyle: {
        width: '100%' as const,
        maxWidth: formW < width ? formW : undefined,
        alignSelf: formW < width ? ('center' as const) : undefined,
        paddingHorizontal: pad,
      },
    };
  }, [width, height, insets.bottom, insets.top, insets.left, insets.right]);
}
