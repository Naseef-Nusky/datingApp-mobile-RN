/** Mirrors datingApp-mobile/src/routes/mobileRoutes.jsx */
export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  SignupEmail: undefined;
  CheckEmail: { email?: string };
  LoginCallback: { token?: string };
  GoogleCallback: {
    token?: string;
    email?: string;
    error?: string;
    login_link_sent?: string;
    openCompleteProfile?: string;
  };
  StripeReturn: { upgrade?: string; refill?: string } | undefined;
  Help: undefined;
  Terms: undefined;
  Privacy: undefined;
  Refund: undefined;
  Safety: undefined;
  About: undefined;
};

export type AppStackParamList = {
  MainTabs: { screen?: keyof MainTabParamList; params?: object } | undefined;
  CompleteProfile: undefined;
  Profile: { userId: string; openChat?: boolean };
  MyProfile: undefined;
  Chat: { userId: string; name?: string; isAiCompanion?: boolean };
  Vip: undefined;
  ComposeEmail: { receiverId?: string; name?: string } | undefined;
  Settings: undefined;
  Presents: { receiverId?: string; name?: string } | undefined;
  Credits: undefined;
  EmailDetail: { emailId: string };
  Help: undefined;
  Terms: undefined;
  Privacy: undefined;
  Refund: undefined;
  Safety: undefined;
  About: undefined;
  StripeReturn: { upgrade?: string; refill?: string } | undefined;
};

export type MainTabParamList = {
  Discover: { openMingle?: boolean } | undefined; // /dashboard
  Inbox: undefined; // /inbox
  Account: undefined; // account hub (frontend ProfileDropdown parity)
};

/** @deprecated use AppStackParamList */
export type RootStackParamList = AppStackParamList;
