import * as Linking from 'expo-linking';
import { getStateFromPath as defaultGetStateFromPath, type LinkingOptions } from '@react-navigation/native';

/**
 * Deep-link map for Capacitor-parity paths.
 * Query `token` is copied onto LoginCallback / GoogleCallback params.
 */
export const linking: LinkingOptions<any> = {
  prefixes: [
    Linking.createURL('/'),
    'com.vantagedating.app://',
    'https://app.vantagedating.com',
  ],
  config: {
    screens: {
      Welcome: '',
      Login: 'login',
      Register: 'register',
      SignupEmail: 'signup-email',
      CheckEmail: 'auth/check-email',
      LoginCallback: 'auth/login-callback',
      GoogleCallback: 'auth/google-callback',
      StripeReturn: 'stripe-return',
      Help: 'help',
      Terms: 'terms',
      Privacy: 'privacy',
      Refund: 'refund',
      Safety: 'safety',
      About: 'about',
      MainTabs: {
        screens: {
          Discover: 'dashboard',
          Chats: 'inbox',
          Emails: 'emails',
          Account: 'account',
        },
      },
      CompleteProfile: 'complete-profile',
      // MyProfile before Profile so /profile/me does not match :userId
      MyProfile: 'profile/me',
      Profile: 'profile/:userId',
      Vip: 'vip',
      ComposeEmail: 'compose-email',
      Settings: 'settings',
      Presents: 'presents',
      Credits: 'credits',
      EmailDetail: 'inbox/email/:emailId',
      Chat: 'chat/:userId',
    },
  },
  getStateFromPath(path, options) {
    let normalized = (path || '').replace(/^\/+/, '');

    if (/^(contact|online-dating-advice)(\?|$)/.test(normalized)) {
      normalized = normalized.replace(/^(contact|online-dating-advice)/, 'help');
    }
    if (
      /^(mature-online-dating|asian-online-dating|gay-online-dating|online-dating-singles)(\?|$)/.test(
        normalized
      )
    ) {
      normalized = normalized.replace(
        /^(mature-online-dating|asian-online-dating|gay-online-dating|online-dating-singles)/,
        ''
      );
      if (normalized.startsWith('?')) normalized = normalized.slice(1);
      if (!normalized || normalized.startsWith('?')) {
        // fall through to welcome / empty
        normalized = normalized.replace(/^\?/, '') ? `?${normalized.replace(/^\?/, '')}` : '';
      }
    }

    const [pathname, search = ''] = normalized.split('?');
    const query: Record<string, string> = {};
    if (search) {
      for (const part of search.split('&')) {
        if (!part) continue;
        const [k, ...rest] = part.split('=');
        if (!k) continue;
        query[decodeURIComponent(k)] = decodeURIComponent(rest.join('=') || '');
      }
    }

    const state = defaultGetStateFromPath(pathname + (search ? `?${search}` : ''), options);
    if (!state?.routes?.length) return state;

    const inject = (name: string, keys: string[]) => {
      const route = findRoute(state, name);
      if (!route) return;
      route.params = { ...(route.params || {}) };
      for (const key of keys) {
        if (query[key] != null && query[key] !== '') {
          (route.params as any)[key] = String(query[key]);
        }
      }
    };

    inject('LoginCallback', ['token']);
    inject('GoogleCallback', ['token', 'email', 'error', 'login_link_sent', 'openCompleteProfile']);
    inject('StripeReturn', ['upgrade', 'refill', 'session_id', 'sessionId']);
    inject('CheckEmail', ['email']);

    return state;
  },
};

function findRoute(state: any, name: string): any | null {
  if (!state?.routes) return null;
  for (const route of state.routes) {
    if (route.name === name) return route;
    if (route.state) {
      const nested = findRoute(route.state, name);
      if (nested) return nested;
    }
  }
  return null;
}
