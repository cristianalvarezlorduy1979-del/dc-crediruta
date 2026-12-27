import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/LoginScreen';
import { RouteTodayScreen } from '../screens/RouteTodayScreen';
import { OverdueScreen } from '../screens/OverdueScreen';
import { LoansScreen } from '../screens/LoansScreen';
import { ClientsScreen } from '../screens/ClientsScreen';
import { CashBoxScreen } from '../screens/CashBoxScreen';
import { COLORS } from '../theme/colors';

const Tab = createBottomTabNavigator();

export const AppNavigator: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerStyle: { backgroundColor: COLORS.primaryDark },
          headerTintColor: '#fff',
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.muted,
          tabBarIcon: ({ color, size }) => {
            const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
              'Ruta Hoy': 'map-outline',
              Morosos: 'alert-circle-outline',
              Préstamos: 'cash-outline',
              Clientes: 'people-outline',
              Caja: 'wallet-outline',
            };
            return <Ionicons name={icons[route.name] || 'ellipse'} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Ruta Hoy" component={RouteTodayScreen} options={{ headerShown: false }} />
        <Tab.Screen name="Morosos" component={OverdueScreen} />
        <Tab.Screen name="Préstamos" component={LoansScreen} />
        <Tab.Screen name="Clientes" component={ClientsScreen} />
        <Tab.Screen name="Caja" component={CashBoxScreen} options={{ title: 'Caja Diaria' }} />
      </Tab.Navigator>
    </NavigationContainer>
  );
};
