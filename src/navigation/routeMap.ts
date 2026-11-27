/**
 * Capacitor mobile routes → React Native screens
 * Source: datingApp-mobile/src/routes/mobileRoutes.jsx
 */
export const MOBILE_ROUTE_MAP = [
  { path: '/', rn: 'Welcome', auth: false },
  { path: '/login', rn: 'Login', auth: false },
  { path: '/register', rn: 'Register', auth: false },
  { path: '/signup-email', rn: 'SignupEmail', auth: false },
  { path: '/auth/check-email', rn: 'CheckEmail', auth: false },
  { path: '/auth/login-callback', rn: 'LoginCallback', auth: false },
  { path: '/auth/google-callback', rn: 'GoogleCallback', auth: false },
  { path: '/stripe-return', rn: 'StripeReturn', auth: false },
  { path: '/help', rn: 'Help', auth: false },
  { path: '/terms', rn: 'Terms', auth: false },
  { path: '/privacy', rn: 'Privacy', auth: false },
  { path: '/refund', rn: 'Refund', auth: false },
  { path: '/safety', rn: 'Safety', auth: false },
  { path: '/about', rn: 'About', auth: false },
  { path: '/contact', rn: 'Help', auth: false, redirectFrom: '/contact' },
  { path: '/online-dating-advice', rn: 'Help', auth: false, redirectFrom: '/online-dating-advice' },
  { path: '/complete-profile', rn: 'CompleteProfile', auth: true },
  { path: '/dashboard', rn: 'Discover', auth: true },
  { path: '/profile/:id', rn: 'Profile', auth: true },
  { path: '/profile/me', rn: 'MyProfile', auth: true },
  { path: '/inbox', rn: 'Inbox', auth: true },
  { path: '/chat/:userId', rn: 'Chat', auth: true },
  { path: '/vip', rn: 'Vip', auth: true },
  { path: '/compose-email', rn: 'ComposeEmail', auth: true },
  { path: '/account', rn: 'Account', auth: true },
] as const;
