/** Mirrors datingApp-mobile/src/routes/mobileRoutes.jsx */
export type AuthStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: { prefilledEmail?: string; prefilledFirstName?: string } | undefined;
  SignupEmail: undefined;
  CheckEmail: { email?: string; loginUrl?: string };
  LoginCallback: { token?: string };
  GoogleCallback: {
    token?: string;
    email?: string;
    error?: string;
    login_link_sent?: string;
    openCompleteProfile?: string;
  };
  StripeReturn:
    | { upgrade?: string; refill?: string; session_id?: string; sessionId?: string }
    | undefined;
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
  Chat: { userId: string; name?: string; avatar?: string | null; isAiCompanion?: boolean };
  Vip: undefined;
  ComposeEmail: { receiverId?: string; name?: string } | undefined;
  Settings: undefined;
  Presents: { receiverId?: string; name?: string; giftId?: string } | undefined;
  Credits: undefined;
  Call: {
    peerUserId: string;
    peerName?: string;
    callType: 'video' | 'voice';
    channelName: string;
    role: 'caller' | 'callee';
  };
  EmailDetail: { emailId: string };
  Help: undefined;
  Terms: undefined;
  Privacy: undefined;
  Refund: undefined;
  Safety: undefined;
  About: undefined;
  StripeReturn:
    | { upgrade?: string; refill?: string; session_id?: string; sessionId?: string }
    | undefined;
};

export type MainTabParamList = {
  Discover: { openMingle?: boolean } | undefined; // /dashboard
  Chats: undefined; // chat list (+ requests)
  Emails: undefined; // email inbox
  Account: undefined; // account hub (frontend ProfileDropdown parity)
};

/** @deprecated use AppStackParamList */
export type RootStackParamList = AppStackParamList;
