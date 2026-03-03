import "react-native-get-random-values"; // Must be first — polyfills crypto.getRandomValues
import { registerRootComponent } from "expo";
import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, LogBox } from "react-native";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";
import Colors from "./src/constants/colors";
import AppNavigator from "./src/navigation/AppNavigator";
import { initializeDatabase } from "./src/services/storageService";
import useWalletStore from "./src/store/useWalletStore";

LogBox.ignoreLogs(["expo-av", "Expo AV has been deprecated"]);

SplashScreen.preventAutoHideAsync().catch(() => {});

/* ── Error Boundary ── */
class ErrorBoundary extends React.Component {
  state = { hasError: false, error: null };
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(err, info) {
    console.error("[SoundWave] ErrorBoundary caught:", err, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={ebStyles.root}>
          <Text style={ebStyles.title}>Something went wrong</Text>
          <Text style={ebStyles.msg}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}
const ebStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0A0A0F",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: { color: "#FF4B6E", fontSize: 22, fontWeight: "bold", marginBottom: 12 },
  msg: { color: "#CCCCDD", fontSize: 14, textAlign: "center" },
});

/* ── Navigation Theme ── */
const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.border,
    notification: Colors.primary,
  },
};

/* ── Main App ── */
function AppInner() {
  const [dbReady, setDbReady] = useState(false);
  const initialize = useWalletStore((s) => s.initialize);
  const isInitialized = useWalletStore((s) => s.isInitialized);

  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    (async () => {
      try {
        await initializeDatabase();
        setDbReady(true);
      } catch (e) {
        console.error("[SoundWave] DB init error:", e);
        setDbReady(true); // continue anyway
      }
    })();
  }, []);

  useEffect(() => {
    if (dbReady) {
      initialize().catch((e) =>
        console.error("[SoundWave] Wallet init error:", e)
      );
    }
  }, [dbReady, initialize]);

  const onLayoutReady = useCallback(async () => {
    if ((fontsLoaded || fontError) && dbReady) {
      await SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError, dbReady]);

  if (!dbReady || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.background }}>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }} onLayout={onLayoutReady}>
      <NavigationContainer theme={navTheme}>
        <AppNavigator />
      </NavigationContainer>
      <StatusBar style="light" />
    </View>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}

registerRootComponent(App);
