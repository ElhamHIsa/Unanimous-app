import { useWindowDimensions } from 'react-native';
import { layout } from '@/constants/theme';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isDesktop: width >= layout.desktopBreakpoint,
    isSmallPhone: width < layout.smallPhoneBreakpoint,
  };
}