import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useColors } from '../../lib/theme';

type Icon = ComponentProps<typeof Ionicons>['name'];

export default function TabsLayout() {
  const c = useColors();
  const tab = (title: string, icon: Icon) => ({
    title,
    tabBarIcon: ({ color, size }: { color: unknown; size: number }) => <Ionicons name={icon} color={color as string} size={size} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brand,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
      }}>
      <Tabs.Screen name="index" options={tab('Clock', 'time-outline')} />
      <Tabs.Screen name="shifts" options={tab('Shifts', 'calendar-outline')} />
      <Tabs.Screen name="history" options={tab('History', 'list-outline')} />
      <Tabs.Screen name="profile" options={tab('Profile', 'person-outline')} />
    </Tabs>
  );
}
