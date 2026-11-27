import { FontAwesome } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { colors } from '../theme';

export type AppIconName = ComponentProps<typeof FontAwesome>['name'];

type Props = {
  name: AppIconName;
  size?: number;
  color?: string;
};

/** FontAwesome icons — same family as Capacitor mobile (react-icons/fa). */
export function AppIcon({ name, size = 20, color = colors.brand }: Props) {
  return <FontAwesome name={name} size={size} color={color} />;
}

export const tabIcons: Record<'Discover' | 'Inbox' | 'Account', AppIconName> = {
  Discover: 'heart',
  Inbox: 'envelope',
  Account: 'user',
};
