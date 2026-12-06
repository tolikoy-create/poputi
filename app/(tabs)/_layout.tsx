import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getLang, subscribeLang } from '../../langStore';

export default function TabLayout() {
  const [lang, setLang] = useState(getLang());
  const insets = useSafeAreaInsets();

  useEffect(() => {
    return subscribeLang(setLang);
  }, []);

  return (
    <Tabs
    screenOptions={{
      tabBarActiveTintColor: '#1E3A8A',
      headerShown: false,
      tabBarStyle: {
        height: 70 + insets.bottom,
        paddingBottom: 6 + insets.bottom,
        paddingTop: 6,
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#E5E7EB',
      },
      tabBarLabelStyle: {
        fontSize: 12,
        lineHeight: 16,
        fontWeight: '600',
        marginBottom: 2,
      },
    }}>
      <Tabs.Screen
        name="index"
        options={{
          title: lang === 'sah' ? 'Айаннар' : 'Поездки',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'car.fill', android: 'directions_car', web: 'directions_car' }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: lang === 'sah' ? 'Эбэргэ' : 'Добавить',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'plus.circle.fill', android: 'add_circle', web: 'add_circle' }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: lang === 'sah' ? 'Кабинет' : 'Профиль',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{ ios: 'person.fill', android: 'person', web: 'person' }}
              tintColor={color}
              size={24}
            />
          ),
        }}
      />
    </Tabs>
  );
}
