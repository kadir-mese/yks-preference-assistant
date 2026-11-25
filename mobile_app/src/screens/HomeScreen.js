/**
 * Ana Ekran
 * YKS Tercih Asistanı uygulamasının giriş ekranı
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  SafeAreaView,
  Platform,
  Dimensions,
  Alert,
} from 'react-native';

const { width } = Dimensions.get('window');

const SCORE_TYPES = ['SAY', 'EA', 'SÖZ', 'TYT', 'DİL'];

export default function HomeScreen({ navigation }) {
  const [userRank, setUserRank] = useState('');
  const [selectedScoreType, setSelectedScoreType] = useState(null);

  const handleNavigate = useCallback(
    (screen) => {
      const params = {};
      if (userRank) {
        const rank = parseInt(userRank, 10);
        if (isNaN(rank) || rank <= 0) {
          Alert.alert('Hata', 'Lütfen geçerli bir sıralama girin.');
          return;
        }
        params.userRank = rank;
      }
      if (selectedScoreType) {
        params.scoreType = selectedScoreType;
      }
      navigation.navigate(screen, params);
    },
    [userRank, selectedScoreType, navigation]
  );

  const handleScoreTypeSelect = useCallback((type) => {
    setSelectedScoreType((prev) => (prev === type ? null : type));
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#1a73e8" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Gradient Başlık Alanı */}
        <View style={styles.headerSection}>
          <View style={styles.headerGradient}>
            <Text style={styles.appIcon}>🎓</Text>
            <Text style={styles.appTitle}>YKS Tercih Asistanı</Text>
            <Text style={styles.appSubtitle}>Sentetik demo verisi · Resmî veri değildir</Text>
            <Text style={styles.appSubtitle}>
              Üniversite tercihlerini akıllıca yap
            </Text>
          </View>
        </View>

        {/* Sıralama Girişi */}
        <View style={styles.inputSection}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📊 Sıralamanı Gir</Text>
            <Text style={styles.cardDescription}>
              YKS başarı sıranı girerek tercihlerinin riskini öğren
            </Text>
            <TextInput
              style={styles.rankInput}
              placeholder="Örn: 50000"
              placeholderTextColor="#adb5bd"
              keyboardType="number-pad"
              value={userRank}
              onChangeText={setUserRank}
              returnKeyType="done"
            />
          </View>
        </View>

        {/* Puan Türü Seçimi */}
        <View style={styles.scoreTypeSection}>
          <Text style={styles.sectionTitle}>📝 Puan Türü Seç</Text>
          <View style={styles.scoreTypeContainer}>
            {SCORE_TYPES.map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.scoreTypeButton,
                  selectedScoreType === type && styles.scoreTypeButtonActive,
                ]}
                onPress={() => handleScoreTypeSelect(type)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.scoreTypeText,
                    selectedScoreType === type && styles.scoreTypeTextActive,
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Hızlı Erişim Kartları */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>🚀 Hızlı Erişim</Text>

          <TouchableOpacity
            style={[styles.actionCard, styles.actionCardPrimary]}
            onPress={() => handleNavigate('ProgramList')}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardContent}>
              <Text style={styles.actionCardIcon}>🔍</Text>
              <View style={styles.actionCardTextContainer}>
                <Text style={styles.actionCardTitle}>Programları Keşfet</Text>
                <Text style={styles.actionCardSubtitle}>
                  Tüm üniversite programlarını incele ve karşılaştır
                </Text>
              </View>
              <Text style={styles.actionCardArrow}>›</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, styles.actionCardSecondary]}
            onPress={() => handleNavigate('Favorites')}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardContent}>
              <Text style={styles.actionCardIcon}>⭐</Text>
              <View style={styles.actionCardTextContainer}>
                <Text style={styles.actionCardTitle}>Favorilerim</Text>
                <Text style={styles.actionCardSubtitle}>
                  Beğendiğin programları kaydet ve takip et
                </Text>
              </View>
              <Text style={styles.actionCardArrow}>›</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionCard, styles.actionCardAccent]}
            onPress={() => handleNavigate('PreferenceList')}
            activeOpacity={0.8}
          >
            <View style={styles.actionCardContent}>
              <Text style={styles.actionCardIcon}>📋</Text>
              <View style={styles.actionCardTextContainer}>
                <Text style={styles.actionCardTitle}>Tercih Listem</Text>
                <Text style={styles.actionCardSubtitle}>
                  Tercih sıranı oluştur ve yönet
                </Text>
              </View>
              <Text style={styles.actionCardArrow}>›</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Alt Bilgi */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Veriler ÖSYM kaynaklarından alınmıştır
          </Text>
          <Text style={styles.footerVersion}>v1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#1a73e8',
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  contentContainer: {
    paddingBottom: 32,
  },
  // Başlık
  headerSection: {
    backgroundColor: '#1a73e8',
    paddingBottom: 32,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerGradient: {
    alignItems: 'center',
    paddingTop: Platform.OS === 'android' ? 48 : 20,
    paddingBottom: 8,
    paddingHorizontal: 20,
  },
  appIcon: {
    fontSize: 56,
    marginBottom: 12,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  appSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    marginTop: 6,
    letterSpacing: 0.3,
  },
  // Sıralama Girişi
  inputSection: {
    marginTop: -20,
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 6,
  },
  cardDescription: {
    fontSize: 14,
    color: '#6c757d',
    marginBottom: 14,
    lineHeight: 20,
  },
  rankInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 14 : 12,
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#e9ecef',
    textAlign: 'center',
  },
  // Puan Türü
  scoreTypeSection: {
    paddingHorizontal: 16,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
  },
  scoreTypeContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  scoreTypeButton: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderWidth: 2,
    borderColor: '#e9ecef',
    minWidth: (width - 72) / 3,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  scoreTypeButtonActive: {
    backgroundColor: '#1a73e8',
    borderColor: '#1a73e8',
  },
  scoreTypeText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#495057',
  },
  scoreTypeTextActive: {
    color: '#ffffff',
  },
  // Hızlı Erişim
  quickActionsSection: {
    paddingHorizontal: 16,
    marginTop: 28,
  },
  actionCard: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  actionCardPrimary: {
    backgroundColor: '#1a73e8',
  },
  actionCardSecondary: {
    backgroundColor: '#667eea',
  },
  actionCardAccent: {
    backgroundColor: '#764ba2',
  },
  actionCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionCardIcon: {
    fontSize: 32,
    marginRight: 14,
  },
  actionCardTextContainer: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 3,
  },
  actionCardSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 18,
  },
  actionCardArrow: {
    fontSize: 28,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '300',
  },
  // Alt Bilgi
  footer: {
    alignItems: 'center',
    marginTop: 32,
    paddingHorizontal: 16,
  },
  footerText: {
    fontSize: 12,
    color: '#adb5bd',
    textAlign: 'center',
  },
  footerVersion: {
    fontSize: 11,
    color: '#ced4da',
    marginTop: 4,
  },
});
