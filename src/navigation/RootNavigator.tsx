import { useEffect } from 'react';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { SignupEmailScreen } from '../screens/SignupEmailScreen';
import { CheckEmailScreen } from '../screens/CheckEmailScreen';
import { LoginCallbackScreen } from '../screens/LoginCallbackScreen';
import { GoogleCallbackScreen } from '../screens/GoogleCallbackScreen';
import { StripeReturnScreen } from '../screens/StripeReturnScreen';
import { CompleteProfileScreen } from '../screens/CompleteProfileScreen';
import { DiscoverScreen } from '../screens/DiscoverScreen';
import { InboxScreen } from '../screens/InboxScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MyProfileScreen } from '../screens/MyProfileScreen';
import { ChatScreen } from '../screens/ChatScreen';
import { VipScreen } from '../screens/VipScreen';
import { ComposeEmailScreen } from '../screens/ComposeEmailScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { PresentsScreen } from '../screens/PresentsScreen';
import { EmailDetailScreen } from '../screens/EmailDetailScreen';
import { CreditsScreen } from '../screens/CreditsScreen';
import { LegalScreen } from '../screens/legal/LegalScreen';
import { AppIcon, tabIcons } from '../components/AppIcon';
import { TabHeaderLogo } from '../components/TabHeaderLogo';
import { useInboxBadges } from '../hooks/useInboxBadges';
import { useStripePaymentReturn } from '../hooks/useStripePaymentReturn';
import { IncomingCallManager } from '../components/IncomingCallManager';
import { CallScreen } from '../screens/CallScreen';
import { linking } from './linking';
import type { AuthStackParamList, AppStackParamList, MainTabParamList } from './types';
import { colors, navTheme, tabBarStyleFor } from '../theme';
import { fontScale } from '../utils/responsive';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const AppStack = createNativeStackNavigator<AppStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

function LegalRoute({ kind }: { kind: 'Help' | 'Terms' | 'Privacy' | 'Refund' | 'Safety' | 'About' }) {
  return <LegalScreen kind={kind} />;
}

const stackScreenOptions = {
  headerStyle: navTheme.headerStyle,
  headerTitleStyle: navTheme.headerTitleStyle,
  headerTintColor: navTheme.headerTintColor,
  headerShadowVisible: navTheme.headerShadowVisible,
  contentStyle: navTheme.contentStyle,
};

function MainTabs() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;
  const iconSize = compact ? 20 : 22;
  const { chatBadge, emailBadge, refresh: refreshBadges } = useInboxBadges();
  const badgeStyle = {
    backgroundColor: colors.brandCoral,
    color: '#fff',
    fontSize: 10,
    fontWeight: '700' as const,
    minWidth: 18,
    height: 18,
    lineHeight: 16,
    borderRadius: 9,
  };

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        ...stackScreenOptions,
        tabBarActiveTintColor: navTheme.tabBarActiveTintColor,
        tabBarInactiveTintColor: navTheme.tabBarInactiveTintColor,
        tabBarStyle: tabBarStyleFor(insets.bottom, compact),
        tabBarLabelStyle: {
          ...navTheme.tabBarLabelStyle,
          fontSize: fontScale(compact ? 10 : 11, width),
        },
        headerLeft: () => <TabHeaderLogo />,
        tabBarIcon: ({ color }) => {
          const name = tabIcons[route.name as keyof typeof tabIcons] || 'circle';
          return <AppIcon name={name} size={iconSize} color={color} />;
        },
      })}
    >
      <Tabs.Screen
        name="Discover"
        component={DiscoverScreen}
        options={{ title: 'Discover' }}
        listeners={{ focus: () => refreshBadges() }}
      />
      <Tabs.Screen
        name="Chats"
        component={InboxScreen}
        options={{
          title: 'Chat',
          tabBarBadge: chatBadge,
          tabBarBadgeStyle: badgeStyle,
        }}
        listeners={{ focus: () => refreshBadges() }}
      />
      <Tabs.Screen
        name="Emails"
        component={InboxScreen}
        options={{
          title: 'Email',
          tabBarBadge: emailBadge,
          tabBarBadgeStyle: badgeStyle,
        }}
        listeners={{ focus: () => refreshBadges() }}
      />
      <Tabs.Screen
        name="Account"
        component={AccountScreen}
        options={{ title: 'Account' }}
        listeners={{ focus: () => refreshBadges() }}
      />
    </Tabs.Navigator>
  );
}

/** Keep MainTabs registered for deep links, but bounce incomplete profiles back. */
function GuardedMainTabs() {
  const { user } = useAuth();
  const navigation = useNavigation<any>();

  useEffect(() => {
    if (user?.registrationComplete === false) {
      navigation.reset({ index: 0, routes: [{ name: 'CompleteProfile' }] });
    }
  }, [user?.registrationComplete, navigation]);

  return <MainTabs />;
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={stackScreenOptions}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Create account' }} />
      <AuthStack.Screen name="SignupEmail" component={SignupEmailScreen} options={{ title: 'Email link' }} />
      <AuthStack.Screen name="CheckEmail" component={CheckEmailScreen} options={{ title: 'Check email' }} />
      <AuthStack.Screen name="LoginCallback" component={LoginCallbackScreen} options={{ title: 'Signing in' }} />
      <AuthStack.Screen name="GoogleCallback" component={GoogleCallbackScreen} options={{ title: 'Google' }} />
      <AuthStack.Screen name="StripeReturn" component={StripeReturnScreen} options={{ title: 'Payment' }} />
      <AuthStack.Screen name="Help" children={() => <LegalRoute kind="Help" />} options={{ title: 'Help' }} />
      <AuthStack.Screen name="Terms" children={() => <LegalRoute kind="Terms" />} options={{ title: 'Terms' }} />
      <AuthStack.Screen name="Privacy" children={() => <LegalRoute kind="Privacy" />} options={{ title: 'Privacy' }} />
      <AuthStack.Screen name="Refund" children={() => <LegalRoute kind="Refund" />} options={{ title: 'Refund' }} />
      <AuthStack.Screen name="Safety" children={() => <LegalRoute kind="Safety" />} options={{ title: 'Safety' }} />
      <AuthStack.Screen name="About" children={() => <LegalRoute kind="About" />} options={{ title: 'About' }} />
    </AuthStack.Navigator>
  );
}

function AppNavigator({ needsCompleteProfile }: { needsCompleteProfile: boolean }) {
  // Cap/web parity: confirm pending Stripe checkout when app resumes.
  useStripePaymentReturn();

  return (
    <>
    <IncomingCallManager />
    <AppStack.Navigator
      initialRouteName={needsCompleteProfile ? 'CompleteProfile' : 'MainTabs'}
      screenOptions={stackScreenOptions}
    >
      <AppStack.Screen
        name="CompleteProfile"
        component={CompleteProfileScreen}
        options={{ title: 'Complete profile', headerBackVisible: !needsCompleteProfile }}
      />
      <AppStack.Screen name="MainTabs" component={GuardedMainTabs} options={{ headerShown: false }} />
      <AppStack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
      <AppStack.Screen name="MyProfile" component={MyProfileScreen} options={{ title: 'My profile' }} />
      <AppStack.Screen name="Chat" component={ChatScreen} />
      <AppStack.Screen name="Vip" component={VipScreen} options={{ title: 'VIP' }} />
      <AppStack.Screen name="ComposeEmail" component={ComposeEmailScreen} options={{ title: 'Compose email' }} />
      <AppStack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <AppStack.Screen name="Presents" component={PresentsScreen} options={{ title: 'Presents' }} />
      <AppStack.Screen name="Credits" component={CreditsScreen} options={{ title: 'Credits' }} />
      <AppStack.Screen
        name="Call"
        component={CallScreen}
        options={{ title: 'Call', headerShown: false, presentation: 'fullScreenModal' }}
      />
      <AppStack.Screen name="EmailDetail" component={EmailDetailScreen} options={{ title: 'Email' }} />
      <AppStack.Screen name="StripeReturn" component={StripeReturnScreen} options={{ title: 'Payment' }} />
      <AppStack.Screen name="Help" children={() => <LegalRoute kind="Help" />} options={{ title: 'Help' }} />
      <AppStack.Screen name="Terms" children={() => <LegalRoute kind="Terms" />} options={{ title: 'Terms' }} />
      <AppStack.Screen name="Privacy" children={() => <LegalRoute kind="Privacy" />} options={{ title: 'Privacy' }} />
      <AppStack.Screen name="Refund" children={() => <LegalRoute kind="Refund" />} options={{ title: 'Refund' }} />
      <AppStack.Screen name="Safety" children={() => <LegalRoute kind="Safety" />} options={{ title: 'Safety' }} />
      <AppStack.Screen name="About" children={() => <LegalRoute kind="About" />} options={{ title: 'About' }} />
    </AppStack.Navigator>
    </>
  );
}

export function RootNavigator() {
  const { user, loading } = useAuth();
  const needsCompleteProfile = Boolean(user && user.registrationComplete === false);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <NavigationContainer linking={linking} key={user ? 'app' : 'auth'}>
      {user ? <AppNavigator needsCompleteProfile={needsCompleteProfile} /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
