/**
 * navigationRef.ts — a ref to the root NavigationContainer so code outside
 * the component tree (push notification listeners) can navigate without
 * threading `navigation` through every provider.
 */
import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './AppNavigator';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export function navigate<RouteName extends keyof RootStackParamList>(
  name: RouteName,
  params?: RootStackParamList[RouteName],
) {
  if (navigationRef.isReady()) {
    // @ts-expect-error — react-navigation's own generic overloads don't
    // narrow cleanly through this helper's indirection; the caller's types
    // are still checked at the call site via RootStackParamList.
    navigationRef.navigate(name, params);
  }
}
