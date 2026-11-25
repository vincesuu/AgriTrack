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
import Sprout from 'lucide-react-native/icons/sprout';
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
import { invalidateAccountRequests } from './src/services/cacheService';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authScreen, setAuthScreen] = useState<
    'welcome' | 'choice' | 'login' | 'register'
  >('welcome');
  const [sessionError, setSessionError] = useState<string | null>(null);
  const authEventReceived = useRef(false);
  const authRevision = useRef(0);
  const mounted = useRef(true);
  const accountId = useRef<string | null>(null);

  const openAuthenticatedSession = async () => {
    const revision = authRevision.current;
    try {
      const nextSession = await getCurrentSession();
      if (mounted.current && revision === authRevision.current) {
        if (accountId.current !== (nextSession?.user.id ?? null)) {
          invalidateAccountRequests();
          accountId.current = nextSession?.user.id ?? null;
        }
        setSession(nextSession);
        setSessionError(null);
      }
    } catch (error) {
      if (mounted.current && revision === authRevision.current) {
        setSessionError(
          error instanceof Error
            ? error.message
            : 'Unable to open your account.',
        );
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    mounted.current = true;
    authEventReceived.current = false;

    const subscription = subscribeToAuthChanges((event, nextSession) => {
      if (!isMounted) {
        return;
      }
      if (accountId.current !== (nextSession?.user.id ?? null)) {
        invalidateAccountRequests();
        accountId.current = nextSession?.user.id ?? null;
      }
      if (event === 'SIGNED_OUT') {
        authRevision.current += 1;
        authEventReceived.current = true;
        setSession(null);
        setSessionError(null);
      } else if (event === 'SIGNED_IN' && nextSession) {
        authRevision.current += 1;
        // Login/registration finish profile setup before opening the first
        // session. An account replacement must still remount authenticated UI.
        setSession(current => (current ? nextSession : current));
      } else if (
        (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        nextSession
      ) {
        authEventReceived.current = true;
        authRevision.current += 1;
        setSession(nextSession);
      }
    });

    const loadSession = async () => {
      try {
        const currentSession = await getCurrentSession();
        if (isMounted && !authEventReceived.current) {
          accountId.current = currentSession?.user.id ?? null;
          setSession(currentSession);
        }
      } catch (error) {
        if (isMounted && !authEventReceived.current) {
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
      mounted.current = false;
      subscription.unsubscribe();
      appStateSubscription.remove();
      stopAuthAutoRefresh();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      {isLoading ? (
        <View style={styles.loading}>
          <View style={styles.loadingMark}>
            <Sprout color={colors.sageBright} size={34} strokeWidth={2} />
          </View>
          <Text style={styles.loadingBrand}>AgriTrack</Text>
          <Text style={styles.loadingTagline}>BOHOL FARM MANAGEMENT</Text>
          <ActivityIndicator
            color={colors.sageBright}
            style={styles.loadingIndicator}
          />
          <Text style={styles.loadingText}>Preparing your farm records…</Text>
        </View>
      ) : session ? (
        <MainTabNavigator key={session.user.id} />
      ) : authScreen === 'welcome' || authScreen === 'choice' ? (
        <AuthEntryScreen
          mode={authScreen}
          initialError={sessionError}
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
    backgroundColor: colors.forestDeep,
  },
  loadingMark: {
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  loadingBrand: {
    marginTop: spacing.md,
    color: colors.surface,
    fontSize: typography.title,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  loadingTagline: {
    marginTop: spacing.xs,
    color: colors.sageBright,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  loadingIndicator: {
    marginTop: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: 'rgba(255,255,255,0.7)',
    fontSize: typography.small,
  },
});

export default App;
