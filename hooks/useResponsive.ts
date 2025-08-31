import { useWindowDimensions } from 'react-native';

/**
 * Simple responsive helpers for sizing & conditional UI tweaks.
 * scale() applies a linear scale relative to 390 baseline (iPhone 14 width).
 * clamp() constrains a value between provided min / max.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isSmallPhone = width < 360 || height < 640; // very small form-factor
  const isTablet = width >= 768;
  const baseWidth = 390; // design baseline
  const scaleFactor = Math.min(1.15, Math.max(0.75, width / baseWidth));

  const scale = (size: number) => Math.round(size * scaleFactor);
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  return { width, height, isSmallPhone, isTablet, scale, clamp, scaleFactor };
}
