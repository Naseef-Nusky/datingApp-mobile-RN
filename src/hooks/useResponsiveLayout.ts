import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  breakpointFor,
  contentMaxWidth,
  discoverColumns,
  fontScale,
  heroHeight,
  isTablet,
  moderateScale,
  screenPadding,
} from '../utils/responsive';

/** Live layout tokens that update on rotation / split view. */
export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const bp = breakpointFor(width);
    const pad = screenPadding(width);
    const maxW = contentMaxWidth(width);
    const cols = discoverColumns(width);
    const gap = width < 360 ? 8 : width < 600 ? 10 : 12;
    const cardPhotoH = Math.round((width - pad * 2 - gap * (cols - 1)) / cols * 1.15);

    return {
      width,
      height,
      bp,
      isTablet: isTablet(width),
      isCompact: bp === 'xs' || bp === 'sm',
      pad,
      gap,
      maxWidth: maxW,
      columns: cols,
      cardPhotoH: Math.max(130, Math.min(cardPhotoH, 220)),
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
      },
      space: (n: number) => moderateScale(n, 0.4, width),
      contentStyle: {
        width: '100%' as const,
        maxWidth: maxW,
        alignSelf: 'center' as const,
        paddingHorizontal: pad,
      },
    };
  }, [width, height, insets.bottom, insets.top, insets.left, insets.right]);
}
