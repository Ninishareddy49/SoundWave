/**
 * @file Navigation Configuration
 *
 * Stack + bottom tab navigation for SoundWave Pay.
 */

import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { View, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Colors from "../constants/colors";

// Screens
import HomeScreen from "../screens/HomeScreen";
import SendScreen from "../screens/SendScreen";
import TransmitScreen from "../screens/TransmitScreen";
import ReceiveScreen from "../screens/ReceiveScreen";
import TransactionHistoryScreen from "../screens/TransactionHistoryScreen";
import SyncScreen from "../screens/SyncScreen";
import SettingsScreen from "../screens/SettingsScreen";

import OnboardingScreen from "../screens/OnboardingScreen";
import useWalletStore from "../store/useWalletStore";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/**
 * Tab icon using Ionicons.
 */
function TabIcon({ name, nameFocused, focused }) {
  return (
    <View style={[styles.tabIconContainer, focused && styles.tabIconFocused]}>
      <Ionicons
        name={focused ? (nameFocused || name) : name}
        size={22}
        color={focused ? Colors.primary : Colors.textMuted}
      />
    </View>
  );
}

/**
 * Bottom tab navigator (Home, History, Sync, Settings).
 */
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon name="home-outline" nameFocused="home" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="History"
        component={TransactionHistoryScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon name="receipt-outline" nameFocused="receipt" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Sync"
        component={SyncScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon name="sync-circle-outline" nameFocused="sync-circle" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon name="settings-outline" nameFocused="settings" focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

/**
 * Root stack navigator (tabs + payment flow screens).
 */
export default function AppNavigator() {
  const isInitialized = useWalletStore((state) => state.isInitialized);

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: Colors.background },
        headerTintColor: Colors.text,
        headerTitleStyle: {
          fontFamily: "Poppins_600SemiBold",
        },
        headerBackTitleVisible: false,
        animation: "slide_from_right",
      }}
    >
      {!isInitialized ? (
        <Stack.Screen
          name="Onboarding"
          component={OnboardingScreen}
          options={{ headerShown: false }}
        />
      ) : (
        <>
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Send"
            component={SendScreen}
            options={{ title: "Send Payment" }}
          />
          <Stack.Screen
            name="Transmit"
            component={TransmitScreen}
            options={{
              title: "Transmitting",
              headerShown: false,
              gestureEnabled: false,
            }}
          />
          <Stack.Screen
            name="Receive"
            component={ReceiveScreen}
            options={{ title: "Receive Payment" }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.card,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
    height: 65,
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
  },
  tabIconContainer: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconFocused: {
    transform: [{ scale: 1.15 }],
  },

});
