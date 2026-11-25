/**
 * Tercih Listesi Ekranı
 * Kullanıcının oluşturduğu sıralı tercih listesi
 */

import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  getPreferenceList,
  removeFromPreferenceList,
  swapPreferenceRanks,
} from '../services/programService';
import {
  calculatePlacementChance,
  getPlacementCategory,
  getPlacementColor,
  getPlacementEmoji,
} from '../utils/riskCalculator';
import { exportPreferenceListToPDF } from '../utils/pdfExporter';

export default function PreferenceListScreen({ navigation, route }) {
  const userRank = route.params?.userRank || null;
  const [preferences, setPreferences] = useState([]);
  const [loading, setLoading] = useState(true);

  // Tercih listesi özetini hesapla
  const summary = React.useMemo(() => {
    let total = preferences.length;
    let guvenli = 0;
    let olasi = 0;
    let riskli = 0;
    let cokRiskli = 0;
    let veriYok = 0;

    if (userRank) {
      preferences.forEach(item => {
        if (item.data_status === 'no_placement') {
          veriYok++;
        } else if (item.success_rank) {
          const chance = parseFloat(calculatePlacementChance(userRank, item.success_rank));
          const category = getPlacementCategory(chance);
          if (category === 'Güvenli') guvenli++;
          else if (category === 'Olası') olasi++;
          else if (category === 'Riskli') riskli++;
          else if (category === 'Çok Riskli') cokRiskli++;
        }
      });
    } else {
      veriYok = preferences.filter(item => item.data_status === 'no_placement').length;
    }

    return { total, guvenli, olasi, riskli, cokRiskli, veriYok };
  }, [preferences, userRank]);

  // Tercih sıralama analizi - problemli çiftleri bul
  const orderAnalysis = React.useMemo(() => {
    if (!userRank || preferences.length < 2) return { warnings: [], hasIssue: false };

    const RISK_PRIORITY = {
      'Çok Riskli': 4,
      'Riskli': 3,
      'Olası': 2,
      'Güvenli': 1,
    };

    // Her tercih için risk seviyesi hesapla
    const risksWithIndex = preferences.map((item, index) => {
      if (item.data_status === 'no_placement' || !item.success_rank) return { index, risk: null, priority: 0 };
      const chance = parseFloat(calculatePlacementChance(userRank, item.success_rank));
      const category = getPlacementCategory(chance);
      const color = getPlacementColor(chance);
      const emoji = getPlacementEmoji(chance);
      return {
        index,
        risk: { sonuc: category, renk: color, emoji },
        priority: RISK_PRIORITY[category] || 0,
      };
    });

    const warnings = [];
    for (let i = 0; i < risksWithIndex.length - 1; i++) {
      const current = risksWithIndex[i];
      if (!current.risk || current.priority === 0) continue;

      for (let j = i + 1; j < risksWithIndex.length; j++) {
        const next = risksWithIndex[j];
        if (!next.risk || next.priority === 0) continue;

        // Eğer üstteki tercih alttakinden daha düşük riskli ise uyarı ver
        if (current.priority < next.priority) {
          warnings.push({
            upperIndex: i + 1,
            lowerIndex: j + 1,
            upperRisk: current.risk.sonuc,
            lowerRisk: next.risk.sonuc,
            upperColor: current.risk.renk,
            lowerColor: next.risk.renk,
          });
        }
      }
    }

    return { warnings, hasIssue: warnings.length > 0 };
  }, [preferences, userRank]);

  // Ekran her odaklandığında yeniden yükle
  useFocusEffect(
    useCallback(() => {
      loadPreferences();
    }, [])
  );

  const loadPreferences = async () => {
    try {
      setLoading(true);
      const data = await getPreferenceList();
      setPreferences(data);
    } catch (error) {
      console.error('Tercih listesi yüklenemedi:', error);
    } finally {
      setLoading(false);
    }
  };

  // Stale closure ve hızlı tıklamaları engellemek için ref ve loading koruması
  const preferencesRef = React.useRef(preferences);
  React.useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  const handleMoveUp = useCallback(
    async (index) => {
      if (index === 0) return;
      if (loading) return; // Yükleme devam ederken veya işlem esnasında tıklamayı engelle
      const current = preferencesRef.current[index];
      const above = preferencesRef.current[index - 1];

      try {
        await swapPreferenceRanks(
          current.id,
          current.rank_order,
          above.id,
          above.rank_order
        );
        await loadPreferences();
      } catch (error) {
        console.error('Sıralama değiştirme hatası:', error);
      }
    },
    [loading]
  );

  const handleMoveDown = useCallback(
    async (index) => {
      if (index >= preferencesRef.current.length - 1) return;
      if (loading) return;
      const current = preferencesRef.current[index];
      const below = preferencesRef.current[index + 1];

      try {
        await swapPreferenceRanks(
          current.id,
          current.rank_order,
          below.id,
          below.rank_order
        );
        await loadPreferences();
      } catch (error) {
        console.error('Sıralama değiştirme hatası:', error);
      }
    },
    [loading]
  );

  const handleRemove = useCallback(
    (programId, programName) => {
      Alert.alert(
        'Tercihi Kaldır',
        `"${programName}" programını tercih listesinden çıkarmak istediğinize emin misiniz?`,
        [
          { text: 'İptal', style: 'cancel' },
          {
            text: 'Kaldır',
            style: 'destructive',
            onPress: async () => {
              try {
                await removeFromPreferenceList(programId);
                await loadPreferences();
              } catch (error) {
                console.error('Tercih kaldırma hatası:', error);
              }
            },
          },
        ]
      );
    },
    []
  );

  const getRiskInfo = useCallback(
    (successRank) => {
      if (!userRank || !successRank) return null;
      const chance = parseFloat(calculatePlacementChance(userRank, successRank));
      return {
        sonuc: getPlacementCategory(chance),
        renk: getPlacementColor(chance),
        emoji: getPlacementEmoji(chance),
        chance,
      };
    },
    [userRank]
  );

  const formatNumber = (num) => {
    if (!num) return '-';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const renderPreferenceItem = useCallback(
    ({ item, index }) => {
      const risk = getRiskInfo(item.success_rank);

      return (
        <TouchableOpacity
          style={styles.preferenceCard}
          onPress={() =>
            navigation.navigate('ProgramDetail', {
              programId: item.id,
              userRank: userRank,
            })
          }
          activeOpacity={0.7}
        >
          <View style={styles.cardRow}>
            {/* Sıra Numarası */}
            <View style={styles.rankNumber}>
              <Text style={styles.rankNumberText}>{index + 1}</Text>
            </View>

            {/* Program Bilgileri */}
            <View style={styles.cardInfo}>
              <Text style={styles.universityName} numberOfLines={1}>
                {item.university_name || 'Bilinmiyor'}
              </Text>
              <Text style={styles.programName} numberOfLines={2}>
                {item.program_name || 'Bilinmiyor'}
              </Text>

              <View style={styles.detailRow}>
                <Text style={styles.detailText}>
                  📍 {item.city || '-'}
                </Text>
                <Text style={[styles.detailText, item.data_status === 'no_placement' && { color: '#9e9e9e', fontStyle: 'italic' }]}>
                  📊 {item.data_status === 'no_placement' ? 'Veri yok' : (item.base_score ? item.base_score.toFixed(2) : '-')}
                </Text>
                <Text style={[styles.detailText, item.data_status === 'no_placement' && { color: '#9e9e9e', fontStyle: 'italic' }]}>
                  🏆 {item.data_status === 'no_placement' ? 'Veri yok' : formatNumber(item.success_rank)}
                </Text>
              </View>

              {/* Risk Göstergesi */}
              {item.data_status === 'no_placement' ? (
                <View
                  style={[
                    styles.riskBadge,
                    { backgroundColor: '#9e9e9e18' },
                  ]}
                >
                  <Text style={styles.riskEmoji}>⚪</Text>
                  <Text style={[styles.riskText, { color: '#9e9e9e' }]}>
                    Veri Yok
                  </Text>
                </View>
              ) : risk && (
                <View
                  style={[
                    styles.riskBadge,
                    { backgroundColor: risk.renk + '18' },
                  ]}
                >
                  <Text style={styles.riskEmoji}>{risk.emoji}</Text>
                  <Text style={[styles.riskText, { color: risk.renk }]}>
                    {risk.sonuc}
                  </Text>
                </View>
              )}
            </View>

            {/* Kontrol Butonları */}
            <View style={styles.controlButtons}>
              <TouchableOpacity
                style={[
                  styles.moveButton,
                  index === 0 && styles.moveButtonDisabled,
                ]}
                onPress={() => handleMoveUp(index)}
                disabled={index === 0}
              >
                <Text
                  style={[
                    styles.moveButtonText,
                    index === 0 && styles.moveButtonTextDisabled,
                  ]}
                >
                  ▲
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.moveButton,
                  index >= preferences.length - 1 && styles.moveButtonDisabled,
                ]}
                onPress={() => handleMoveDown(index)}
                disabled={index >= preferences.length - 1}
              >
                <Text
                  style={[
                    styles.moveButtonText,
                    index >= preferences.length - 1 &&
                      styles.moveButtonTextDisabled,
                  ]}
                >
                  ▼
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() =>
                  handleRemove(item.id, item.program_name)
                }
              >
                <Text style={styles.deleteButtonText}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      );
    },
    [
      getRiskInfo,
      navigation,
      userRank,
      preferences.length,
      handleMoveUp,
      handleMoveDown,
      handleRemove,
    ]
  );

  const renderSummaryCard = () => {
    if (preferences.length === 0) return null;

    return (
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>📊 Tercih Listesi Özeti</Text>

        {!userRank ? (
          <View style={styles.noRankWarning}>
            <Text style={styles.noRankWarningText}>
              ⚠️ Tercih özeti için başarı sıranı ana ekrandan gir.
            </Text>
          </View>
        ) : (
          <View style={styles.summaryGrid}>
            <View style={[styles.summaryItem, { borderColor: '#764ba2' }]}>
              <Text style={[styles.summaryCount, { color: '#764ba2' }]}>{summary.total}</Text>
              <Text style={styles.summaryLabel}>Toplam</Text>
            </View>
            <View style={[styles.summaryItem, { borderColor: '#4CAF50' }]}>
              <Text style={[styles.summaryCount, { color: '#4CAF50' }]}>{summary.guvenli}</Text>
              <Text style={styles.summaryLabel}>Güvenli</Text>
            </View>
            <View style={[styles.summaryItem, { borderColor: '#FFC107' }]}>
              <Text style={[styles.summaryCount, { color: '#FFC107' }]}>{summary.olasi}</Text>
              <Text style={styles.summaryLabel}>Olası</Text>
            </View>
            <View style={[styles.summaryItem, { borderColor: '#FF9800' }]}>
              <Text style={[styles.summaryCount, { color: '#FF9800' }]}>{summary.riskli}</Text>
              <Text style={styles.summaryLabel}>Riskli</Text>
            </View>
            <View style={[styles.summaryItem, { borderColor: '#F44336' }]}>
              <Text style={[styles.summaryCount, { color: '#F44336' }]}>{summary.cokRiskli}</Text>
              <Text style={styles.summaryLabel}>Çok Riskli</Text>
            </View>
            {summary.veriYok > 0 && (
              <View style={[styles.summaryItem, { borderColor: '#9e9e9e' }]}>
                <Text style={[styles.summaryCount, { color: '#9e9e9e' }]}>{summary.veriYok}</Text>
                <Text style={styles.summaryLabel}>Veri Yok</Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderOrderAnalysisCard = () => {
    if (preferences.length < 2) return null;

    return (
      <View style={styles.analysisCard}>
        <Text style={styles.analysisTitle}>🔍 Tercih Sıralama Analizi</Text>

        {!userRank ? (
          <View style={styles.noRankWarning}>
            <Text style={styles.noRankWarningText}>
              ⚠️ Tercih analizi için başarı sıranı gir.
            </Text>
          </View>
        ) : orderAnalysis.hasIssue ? (
          <View>
            <View style={styles.analysisWarningBox}>
              <Text style={styles.analysisWarningText}>
                Tercih listende sıralama açısından dikkat edilmesi gereken noktalar var. Daha riskli veya daha çok istediğin programları üst sıralara, daha güvenli programları alt sıralara yerleştirmen daha mantıklı olabilir.
              </Text>
            </View>
            <View style={styles.analysisPairsList}>
              {orderAnalysis.warnings.slice(0, 5).map((w, idx) => (
                <View key={idx} style={styles.analysisPairItem}>
                  <Text style={styles.analysisPairIcon}>⚠️</Text>
                  <Text style={styles.analysisPairText}>
                    <Text style={{ fontWeight: '700' }}>{w.upperIndex}.</Text> tercihteki{' '}
                    <Text style={{ fontWeight: '700', color: w.upperColor }}>{w.upperRisk}</Text>{' '}
                    program,{' '}
                    <Text style={{ fontWeight: '700' }}>{w.lowerIndex}.</Text> tercihteki{' '}
                    <Text style={{ fontWeight: '700', color: w.lowerColor }}>{w.lowerRisk}</Text>{' '}
                    programdan önce geliyor.
                  </Text>
                </View>
              ))}
              {orderAnalysis.warnings.length > 5 && (
                <Text style={styles.analysisMoreText}>
                  ve {orderAnalysis.warnings.length - 5} uyarı daha...
                </Text>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.analysisSuccessBox}>
            <Text style={styles.analysisSuccessText}>
              ✅ Tercih sıralaman genel strateji açısından dengeli görünüyor.
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderListHeader = () => (
    <View>
      {renderSummaryCard()}
      {renderOrderAnalysisCard()}
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>📋</Text>
      <Text style={styles.emptyTitle}>Tercih listeniz boş</Text>
      <Text style={styles.emptySubtitle}>
        Program detay sayfasından programları tercih listenize ekleyebilirsiniz.
      </Text>
      <TouchableOpacity
        style={styles.emptyActionButton}
        onPress={() => navigation.navigate('ProgramList', { userRank })}
        activeOpacity={0.8}
      >
        <Text style={styles.emptyActionText}>Programları Keşfet</Text>
      </TouchableOpacity>
    </View>
  );

  const keyExtractor = useCallback(
    (item) => `pref-${item.id}-${item.rank_order}`,
    []
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#764ba2" />
        <Text style={styles.loadingText}>Tercih listesi yükleniyor...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {preferences.length > 0 && (
        <View style={styles.headerBar}>
          <View style={styles.headerLeft}>
            <Text style={styles.headerIcon}>📋</Text>
            <Text style={styles.headerTitle}>
              Toplam {preferences.length} tercih
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.pdfButton}
              onPress={() => exportPreferenceListToPDF(preferences, userRank, summary)}
              activeOpacity={0.7}
            >
              <Text style={styles.pdfButtonText}>📄 Rapor Paylaş</Text>
            </TouchableOpacity>
            {userRank && (
              <View style={styles.rankBadge}>
                <Text style={styles.rankBadgeText}>
                  Sıra: {formatNumber(userRank)}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}

      <FlatList
        data={preferences}
        renderItem={renderPreferenceItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={renderEmptyState}
        ListHeaderComponent={renderListHeader}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#6c757d',
  },
  // Başlık Çubuğu
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  rankBadge: {
    backgroundColor: '#f0e6ff',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  rankBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#764ba2',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pdfButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginRight: 6,
  },
  pdfButtonText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  // Liste
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexGrow: 1,
  },
  preferenceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    marginBottom: 10,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  // Sıra Numarası
  rankNumber: {
    width: 44,
    backgroundColor: '#764ba2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankNumberText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  // Program Bilgileri
  cardInfo: {
    flex: 1,
    padding: 14,
  },
  universityName: {
    fontSize: 12,
    color: '#6c757d',
    fontWeight: '500',
    marginBottom: 3,
  },
  programName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 8,
    lineHeight: 19,
  },
  detailRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  detailText: {
    fontSize: 11,
    color: '#6c757d',
  },
  riskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  riskEmoji: {
    fontSize: 12,
  },
  riskText: {
    fontSize: 12,
    fontWeight: '700',
  },
  // Kontrol Butonları
  controlButtons: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 4,
  },
  moveButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#f0f2f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moveButtonDisabled: {
    backgroundColor: '#f8f9fa',
  },
  moveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#495057',
  },
  moveButtonTextDisabled: {
    color: '#ced4da',
  },
  deleteButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#fde8e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F44336',
  },
  // Boş Durum
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyActionButton: {
    backgroundColor: '#764ba2',
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 13,
  },
  emptyActionText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  // Tercih Listesi Özeti Styling
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
  },
  noRankWarning: {
    backgroundColor: '#fff3cd',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ffeeba',
  },
  noRankWarningText: {
    fontSize: 13,
    color: '#856404',
    fontWeight: '600',
    textAlign: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  summaryItem: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  summaryCount: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 2,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6c757d',
    textAlign: 'center',
  },
  // Tercih Sıralama Analizi Styling
  analysisCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  analysisTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
  },
  analysisWarningBox: {
    backgroundColor: '#fff3e0',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#ffe0b2',
    marginBottom: 12,
  },
  analysisWarningText: {
    fontSize: 13,
    color: '#e65100',
    lineHeight: 19,
  },
  analysisSuccessBox: {
    backgroundColor: '#e8f5e9',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#c8e6c9',
  },
  analysisSuccessText: {
    fontSize: 13,
    color: '#2e7d32',
    fontWeight: '600',
    textAlign: 'center',
  },
  analysisPairsList: {
    gap: 8,
  },
  analysisPairItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fafafa',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  analysisPairIcon: {
    fontSize: 14,
    marginRight: 8,
    marginTop: 1,
  },
  analysisPairText: {
    fontSize: 12,
    color: '#495057',
    lineHeight: 18,
    flex: 1,
  },
  analysisMoreText: {
    fontSize: 12,
    color: '#6c757d',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 4,
  },
});
