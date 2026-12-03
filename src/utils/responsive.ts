import { Dimensions, PixelRatio, Platform } from 'react-native';

const BASE_WIDTH = 390; // iPhone 14 / common design width

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export function getWindow() {
  return Dimensions.get('window');
}

/** Scale size from design width. */
export function scale(size: number, width = getWindow().width) {
  return (width / BASE_WIDTH) * size;
}

/** Softer scale so type/spacing don't explode on tablets. */
export function moderateScale(size: number, factor = 0.45, width = getWindow().width) {
  return size + (scale(size, width) - size) * factor;
}

export function fontScale(size: number, width = getWindow().width) {
  // Scale against a capped width so iPad grows text without exploding in landscape
  const refW = Math.min(Math.max(width, BASE_WIDTH), 834); // iPad portrait-ish cap
  const factor = isTablet(width) ? 0.55 : 0.35;
  let scaled = moderateScale(size, factor, refW);
  if (isTablet(width)) {
    scaled *= 1.12; // extra readability on iPad
  }
  // Keep readable on accessibility font settings without overflowing layout
  const maxBump = PixelRatio.getFontScale() > 1.2 ? 1.15 : 1;
  const maxSize = isTablet(width) ? size * 1.45 : size * 1.25;
  return Math.round(PixelRatio.roundToNearestPixel(Math.min(scaled * maxBump, maxSize)));
}

export function breakpointFor(width = getWindow().width): Breakpoint {
  if (width < 360) return 'xs';
  if (width < 400) return 'sm';
  if (width < 600) return 'md';
  if (width < 900) return 'lg';
  return 'xl';
}

export function discoverColumns(width = getWindow().width) {
  if (width >= 1100) return 4;
  if (width >= 768) return 3;
  return 2;
}

/** Full width on phones and iPad — no centered container. */
export function contentMaxWidth(width = getWindow().width) {
  return width;
}

/** Auth forms stay a bit narrower on very wide screens only. */
export function formMaxWidth(width = getWindow().width) {
  if (width >= 900) return 520;
  return width;
}

export function screenPadding(width = getWindow().width) {
  const bp = breakpointFor(width);
  if (bp === 'xs') return 12;
  if (bp === 'sm') return 16;
  if (bp === 'md') return 20;
  if (bp === 'lg') return 24;
  return 28;
}

export function isTablet(width = getWindow().width) {
  return width >= 768 || (Platform.OS === 'ios' && Platform.isPad);
}

export function heroHeight(width = getWindow().width, height = getWindow().height) {
  const ratio = width >= 700 ? 0.38 : 0.42;
  return Math.min(Math.round(height * ratio), width >= 700 ? 420 : 340);
}
