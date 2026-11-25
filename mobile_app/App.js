/**
 * YKS Tercih Asistanı
 * Ana uygulama bileşeni - Navigasyon ve veritabanı başlatma
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  StatusBar,
  Platform,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { initDatabase } from './src/database/db';
import HomeScreen from './src/screens/HomeScreen';
import ProgramListScreen from './src/screens/ProgramListScreen';
import ProgramDetailScreen from './src/screens/ProgramDetailScreen';
import FavoritesScreen from './src/screens/FavoritesScreen';
import PreferenceListScreen from './src/screens/PreferenceListScreen';

const Stack = createNativeStackNavigator();

// Ortak başlık stili
const screenOptions = {
  headerStyle: {
    backgroundColor: '#1a73e8',
  },
  headerTintColor: '#ffffff',
  headerTitleStyle: {
    fontWeight: '700',
    fontSize: 17,
  },
  headerShadowVisible: false,
  headerBackTitle: 'Geri',
  headerBackTitleVisible: true,
  contentStyle: {
    backgroundColor: '#f5f7fa',
  },
  animation: Platform.OS === 'ios' ? 'default' : 'slide_from_right',
};

/**
 * Yükleniyor Ekranı
 */
function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" />
      <View style={styles.loadingContent}>
        <Text style={styles.loadingIcon}>🎓</Text>
        <Text style={styles.loadingTitle}>YKS Tercih Asistanı</Text>
        <ActivityIndicator
          size="large"
          color="#ffffff"
          style={styles.loadingSpinner}
        />
        <Text style={styles.loadingText}>Veritabanı hazırlanıyor...</Text>
      </View>
    </View>
  );
}

/**
 * Hata Ekranı
 */
function ErrorScreen({ error }) {
  return (
    <View style={styles.errorContainer}>
      <StatusBar barStyle="dark-content" backgroundColor="#f5f7fa" />
      <Text style={styles.errorIcon}>⚠️</Text>
      <Text style={styles.errorTitle}>Bir hata oluştu</Text>
      <Text style={styles.errorMessage}>
        Uygulama başlatılırken bir sorun oluştu. Lütfen uygulamayı yeniden başlatın.
      </Text>
      <Text style={styles.errorDetail}>{error?.message || 'Bilinmeyen hata'}</Text>
    </View>
  );
}

export default function App() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initialize() {
      try {
        // Veritabanını başlat
        await initDatabase();

        if (isMounted) {
          setIsReady(true);
        }
      } catch (err) {
        console.error('Uygulama başlatma hatası:', err);
        if (isMounted) {
          setError(err);
        }
      }
    }

    initialize();

    return () => {
      isMounted = false;
    };
  }, []);

  // Yükleniyor
  if (!isReady && !error) {
    return <LoadingScreen />;
  }

  // Hata durumu
  if (error) {
    return <ErrorScreen error={error} />;
  }

  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" />
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={screenOptions}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="ProgramList"
          component={ProgramListScreen}
          options={{ title: 'Programlar' }}
        />
        <Stack.Screen
          name="ProgramDetail"
          component={ProgramDetailScreen}
          options={{ title: 'Program Detayı' }}
        />
        <Stack.Screen
          name="Favorites"
          component={FavoritesScreen}
          options={{
            title: 'Favorilerim',
            headerStyle: {
              backgroundColor: '#667eea',
            },
          }}
        />
        <Stack.Screen
          name="PreferenceList"
          component={PreferenceListScreen}
          options={{
            title: 'Tercih Listem',
            headerStyle: {
              backgroundColor: '#764ba2',
            },
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  // Yükleniyor
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContent: {
    alignItems: 'center',
  },
  loadingIcon: {
    fontSize: 72,
    marginBottom: 20,
  },
  loadingTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 32,
    letterSpacing: 0.5,
  },
  loadingSpinner: {
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.8)',
  },
  // Hata
  errorContainer: {
    flex: 1,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
  },
  errorMessage: {
    fontSize: 15,
    color: '#6c757d',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  errorDetail: {
    fontSize: 12,
    color: '#adb5bd',
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
