import React, { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  createNavigationContainerRef,
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { InitialLoadingScreen } from '../components/InitialLoadingScreen';
import { LiquidGlassTabBar } from '../components/LiquidGlassTabBar';
import { useApp } from '../context/AppContext';
import { AuthPromptProvider } from './AuthPromptContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { CartScreen } from '../screens/cart/CartScreen';
import { WishlistScreen } from '../screens/cart/WishlistScreen';
import { CategoriesScreen } from '../screens/catalog/CategoriesScreen';
import { ProductDetailScreen } from '../screens/catalog/ProductDetailScreen';
import { CheckoutScreen } from '../screens/checkout/CheckoutScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { NotificationsScreen } from '../screens/orders/NotificationsScreen';
import { OrderConfirmationScreen } from '../screens/orders/OrderConfirmationScreen';
import { OrderHistoryScreen } from '../screens/orders/OrderHistoryScreen';
import { OrderTrackingScreen } from '../screens/orders/OrderTrackingScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { AddressFormScreen } from '../screens/profile/AddressFormScreen';
import { ManageAddressesScreen } from '../screens/profile/ManageAddressesScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../theme/ThemeContext';
import {
  MainTabParamList,
  RootStackParamList,
} from '../types';
import {
  isActiveOrderStatus,
  resolveNotificationTarget,
} from '../utils/orderLogic';

const Tab = createBottomTabNavigator<MainTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
export const rootNavigationRef = createNavigationContainerRef<RootStackParamList>();

const MainTabsNavigator: React.FC = () => {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { cartTotals, orders } = useApp();

  const activeOrderCount = orders.filter((o) =>
    isActiveOrderStatus(o.status),
  ).length;

  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: 'none',
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ title: t('tab.home') }}
      />
      <Tab.Screen
        name="CategoriesTab"
        component={CategoriesScreen}
        options={{ title: t('tab.categories') }}
      />
      <Tab.Screen
        name="CartTab"
        component={CartScreen}
        options={{
          title: t('tab.cart'),
          tabBarBadge:
            cartTotals.itemCount > 0 ? cartTotals.itemCount : undefined,
        }}
      />
      <Tab.Screen
        name="OrdersTab"
        component={OrderHistoryScreen}
        options={{
          title: t('tab.orders'),
          tabBarBadge: activeOrderCount > 0 ? activeOrderCount : undefined,
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ title: t('tab.profile') }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  const { isHydrated, currentUser, markNotificationRead } = useApp();
  const { colors, isDark } = useTheme();
  const handledNotifResponsesRef = useRef<Set<string>>(new Set());
  const prevUserRef = useRef(currentUser);

  const handleOpenAuth = useCallback((params?: RootStackParamList['Auth']) => {
    if (rootNavigationRef.isReady()) {
      rootNavigationRef.navigate('Auth', params);
    }
  }, []);

  useEffect(() => {
    const hadUser = Boolean(prevUserRef.current);
    prevUserRef.current = currentUser;
    if (hadUser && !currentUser && rootNavigationRef.isReady()) {
      const currentRouteName = rootNavigationRef.getCurrentRoute()?.name;
      const protectedRoutes = new Set([
        'Wishlist',
        'Checkout',
        'OrderConfirmation',
        'OrderTracking',
        'Notifications',
        'EditProfile',
        'ManageAddresses',
        'AddressForm',
        'Auth',
      ]);
      if (currentRouteName && protectedRoutes.has(currentRouteName)) {
        rootNavigationRef.reset({
          index: 0,
          routes: [{ name: 'MainTabs', params: { screen: 'HomeTab' } }],
        });
      }
    }
  }, [currentUser]);

  const routeFromNotificationResponse = useCallback(
    (response: Notifications.NotificationResponse | null | undefined) => {
      if (!response || !currentUser) return;
      const reqId = response.notification?.request?.identifier ?? '';
      const rawData = (response.notification?.request?.content?.data ?? {}) as Record<
        string,
        unknown
      >;
      const notificationId =
        typeof rawData.notificationId === 'string' ? rawData.notificationId : '';
      const dedupeKey = `${reqId}:${notificationId}`;
      if (handledNotifResponsesRef.current.has(dedupeKey)) return;
      handledNotifResponsesRef.current.add(dedupeKey);

      if (notificationId) {
        markNotificationRead(notificationId);
      }

      const target = resolveNotificationTarget({
        orderId: typeof rawData.orderId === 'string' ? rawData.orderId : '',
        orderNumber:
          typeof rawData.orderNumber === 'string' ? rawData.orderNumber : '',
        type: typeof rawData.type === 'string' ? rawData.type : '',
        categoryId:
          typeof rawData.categoryId === 'string' ? rawData.categoryId : '',
      });

      const navigateWhenReady = () => {
        if (!rootNavigationRef.isReady()) return;
        if (target.kind === 'order') {
          rootNavigationRef.navigate('OrderTracking', {
            orderId: target.orderId,
          });
        } else if (target.kind === 'support') {
          rootNavigationRef.navigate('EditProfile');
        } else if (target.kind === 'category') {
          rootNavigationRef.navigate('MainTabs', {
            screen: 'CategoriesTab',
            params: {
              initialCategory: target.categoryId,
              focusToken: Date.now(),
            },
          });
        } else {
          rootNavigationRef.navigate('Notifications');
        }
      };

      if (rootNavigationRef.isReady()) {
        navigateWhenReady();
      } else {
        setTimeout(navigateWhenReady, 250);
      }
    },
    [currentUser, markNotificationRead],
  );

  useEffect(() => {
    if (Platform.OS === 'web' || !isHydrated || !currentUser) return;

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) {
      routeFromNotificationResponse(lastResponse);
    }

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      routeFromNotificationResponse(response);
    });
    return () => {
      sub.remove();
    };
  }, [currentUser, isHydrated, routeFromNotificationResponse]);

  if (!isHydrated) {
    return <InitialLoadingScreen />;
  }

  const navTheme = isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: colors.primary,
          background: colors.canvas,
          card: colors.surface,
          text: colors.textPrimary,
          border: colors.border,
          notification: colors.cyanSoft,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: colors.primary,
          background: colors.canvas,
          card: colors.surface,
          text: colors.textPrimary,
          border: colors.border,
          notification: colors.cyanSoft,
        },
      };

  return (
    <NavigationContainer ref={rootNavigationRef} theme={navTheme}>
      <AuthPromptProvider
        currentUser={currentUser}
        onNavigateToAuth={handleOpenAuth}
      >
        <RootStack.Navigator
          initialRouteName="MainTabs"
          screenOptions={{
            headerShown: false,
            animation: 'default',
            contentStyle: { backgroundColor: colors.canvas },
          }}
        >
          <RootStack.Screen name="MainTabs" component={MainTabsNavigator} />
          <RootStack.Screen name="ProductDetail" component={ProductDetailScreen} />
          <RootStack.Screen name="Wishlist" component={WishlistScreen} />
          <RootStack.Screen name="Checkout" component={CheckoutScreen} />
          <RootStack.Screen
            name="OrderConfirmation"
            component={OrderConfirmationScreen}
          />
          <RootStack.Screen
            name="OrderTracking"
            component={OrderTrackingScreen}
          />
          <RootStack.Screen
            name="Notifications"
            component={NotificationsScreen}
          />
          <RootStack.Screen name="EditProfile" component={EditProfileScreen} />
          <RootStack.Screen
            name="ManageAddresses"
            component={ManageAddressesScreen}
          />
          <RootStack.Screen
            name="AddressForm"
            component={AddressFormScreen}
          />
          <RootStack.Screen
            name="Auth"
            component={LoginScreen}
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
              gestureEnabled: true,
            }}
          />
        </RootStack.Navigator>
      </AuthPromptProvider>
    </NavigationContainer>
  );
};
