/**
 * Navigate to App-stack screens from nested tabs (Account/Chats/Emails/Discover),
 * or to sibling tabs. Mirrors how frontend Header/ProfileDropdown jump around.
 */
export function navigateApp(navigation: any, route: string, params?: object) {
  if (!navigation) return;

  // Tab routes live on MainTabs
  if (route === 'Discover' || route === 'Chats' || route === 'Emails' || route === 'Account' || route === 'Inbox') {
    const tabRoute = route === 'Inbox' ? 'Chats' : route;
    // Prefer jumping via parent MainTabs when available
    const parent = navigation.getParent?.();
    if (parent) {
      parent.navigate('MainTabs', { screen: tabRoute, params });
      return;
    }
    navigation.navigate(tabRoute, params);
    return;
  }

  // Stack screens: bubble to root app stack
  let nav = navigation;
  for (let i = 0; i < 4; i++) {
    const state = nav.getState?.();
    const names: string[] = state?.routeNames || [];
    if (names.includes(route)) {
      nav.navigate(route, params);
      return;
    }
    const parent = nav.getParent?.();
    if (!parent) break;
    nav = parent;
  }

  // Fallback — React Navigation will search parents
  navigation.navigate(route, params);
}
