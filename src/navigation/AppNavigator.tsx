import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  createNavigationContainerRef,
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AnoshLogo } from '../components/AnoshLogo';
import { LiquidGlassTabBar } from '../components/LiquidGlassTabBar';
import { FloatingBob } from '../components/Motion';
import { useApp } from '../context/AppContext';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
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
import { FONTS } from '../theme/tokens';
import {
  AuthStackParamList,
  MainTabParamList,
  RootStackParamList,
} from '../types';
import {
  isActiveOrderStatus,
  resolveNotificationTarget,
} from '../utils/orderLogic';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
export const rootNavigationRef = createNavigationContainerRef<RootStackParamList>();

const AuthNavigator: React.FC = () => {
  const { colors } = useTheme();
  return (
    <AuthStack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        gestureEnabled: true,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStack.Navigator>
  );
};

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
  const { t } = useLanguage();
  const handledNotifResponsesRef = useRef<Set<string>>(new Set());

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
    return (
      <View style={[styles.splash, { backgroundColor: colors.primary }]}>
        <FloatingBob amplitude={6} duration={2200}>
          <AnoshLogo size="lg" showTagline onDarkBg />
        </FloatingBob>
        <ActivityIndicator
          size="large"
          color="#FFFFFF"
          style={styles.loader}
        />
        <Text style={styles.loadingText}>{t('splash.loading')}</Text>
      </View>
    );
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
      {currentUser ? (
        <RootStack.Navigator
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
        </RootStack.Navigator>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loader: {
    marginTop: 28,
  },
  loadingText: {
    fontFamily: FONTS.bodyMedium,
    color: '#FFE4E6',
    fontSize: 13.5,
    fontWeight: '500',
    marginTop: 12,
  },
});
