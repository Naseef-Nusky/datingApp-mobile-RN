import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RegistrationWizard } from '../components/RegistrationWizard';
import type { AuthStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation, route }: Props) {
  const prefilledEmail = route.params?.prefilledEmail || '';
  const prefilledFirstName = route.params?.prefilledFirstName || '';

  const goLogin = () => {
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else goLogin();
  };

  return (
    <RegistrationWizard
      prefilledEmail={prefilledEmail}
      prefilledFirstName={prefilledFirstName}
      onGoLogin={goLogin}
      onComplete={goLogin}
      onBackFromStart={goBack}
    />
  );
}
