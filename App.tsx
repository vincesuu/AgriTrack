import './global.css';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, spacing, typography } from './src/constants/theme';
import {
  getCurrentSession,
  startAuthAutoRefresh,
  stopAuthAutoRefresh,
  subscribeToAuthChanges,
} from './src/services/authService';
import MainTabNavigator from './src/navigation/MainTabNavigator';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import AuthEntryScreen from './src/screens/AuthEntryScreen';
import type { Session } from '@supabase/supabase-js';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authScreen, setAuthScreen] = useState<
    'welcome' | 'choice' | 'login' | 'register'
  >('welcome');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const authEventReceived = useRef(false);

  const openAuthenticatedSession = async () => {
    try {
      setSession(await getCurrentSession());
      setSessionError(null);
    } catch (error) {
      setSessionError(
        error instanceof Error
          ? error.message
          : 'Unable to open your account.',
      );
    }
  };

  useEffect(() => {
    let isMounted = true;
    authEventReceived.current = false;

    const subscription = subscribeToAuthChanges((event, nextSession) => {
      if (event === 'SIGNED_OUT') {
        authEventReceived.current = true;
        setSession(null);
        setSessionError(null);
      } else if (
        (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        nextSession
      ) {
        authEventReceived.current = true;
        setSession(nextSession);
      }
    });

    const loadSession = async () => {
      try {
        const currentSession = await getCurrentSession();
        if (isMounted && !authEventReceived.current) {
          setSession(currentSession);
        }
      } catch (error) {
        if (isMounted) {
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Unable to restore your session.',
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadSession();

    const handleAppStateChange = (state: string) => {
      if (state === 'active') {
        startAuthAutoRefresh();
      } else {
        stopAuthAutoRefresh();
      }
    };

    startAuthAutoRefresh();
    const appStateSubscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      appStateSubscription.remove();
      stopAuthAutoRefresh();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingText}>Restoring your session…</Text>
        </View>
      ) : session ? (
        <MainTabNavigator />
      ) : authScreen === 'welcome' || authScreen === 'choice' ? (
        <AuthEntryScreen
          mode={authScreen}
          initialError={sessionError}
          onGetStarted={() => setAuthScreen('choice')}
          onOpenLogin={() => setAuthScreen('login')}
          onOpenRegister={() => setAuthScreen('register')}
        />
      ) : authScreen === 'register' ? (
        <RegisterScreen
          onAuthenticated={openAuthenticatedSession}
          onOpenLogin={() => setAuthScreen('login')}
          onBackToEntry={() => setAuthScreen('choice')}
        />
      ) : (
        <LoginScreen
          initialError={sessionError}
          onAuthenticated={openAuthenticatedSession}
          onOpenRegister={() => setAuthScreen('register')}
          onBackToEntry={() => setAuthScreen('choice')}
        />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  loadingText: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: typography.small,
  },
});

export default App;
