/**
 * Program Detay Ekranı
 * Seçilen programın tüm detaylarını gösterir
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import {
  getProgramById,
  addToFavorites,
  removeFromFavorites,
  isFavorite,
  addToPreferenceList,
  removeFromPreferenceList,
  isInPreferenceList,
  getCityProfile,
  getProgramScoreHistory,
} from '../services/programService';
import { getSalaryByDepartment, formatSalary, getConfidenceColor } from '../services/salaryService';
import { calculatePlacementChance, getPlacementColor, getPlacementLabel, getPlacementEmoji } from '../utils/riskCalculator';

// Türkçe karakter duyarlı baş harf büyütme yardımcı fonksiyonu
const toTurkishTitleCase = (str) => {
  if (!str) return '';
  return str.split(' ').map(word => {
    if (!word) return '';
    let first = word.charAt(0);
    if (first === 'i') first = 'İ';
    else if (first === 'ı') first = 'I';
    else if (first === 'ş') first = 'Ş';
    else if (first === 'ç') first = 'Ç';
    else if (first === 'ğ') first = 'Ğ';
    else if (first === 'ö') first = 'Ö';
    else if (first === 'ü') first = 'Ü';
    else first = first.toUpperCase();

    const rest = word.slice(1);
    let restLower = '';
    for (let i = 0; i < rest.length; i++) {
      const char = rest.charAt(i);
      if (char === 'İ') restLower += 'i';
      else if (char === 'I') restLower += 'ı';
      else if (char === 'Ş') restLower += 'ş';
      else if (char === 'Ç') restLower += 'ç';
      else if (char === 'Ğ') restLower += 'ğ';
      else if (char === 'Ö') restLower += 'ö';
      else if (char === 'Ü') restLower += 'ü';
      else restLower += char.toLowerCase();
    }
    return first + restLower;
  }).join(' ');
};

export default function ProgramDetailScreen({ route, navigation }) {
  const { programId, userRank: initialUserRank } = route.params;

  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFav, setIsFav] = useState(false);
  const [isInPref, setIsInPref] = useState(false);
  const [salaryInfo, setSalaryInfo] = useState(null);
  const [salaryLoading, setSalaryLoading] = useState(false);
  const [cityProfile, setCityProfile] = useState(null);
  const [cityLoading, setCityLoading] = useState(false);
  const [scoreHistory, setScoreHistory] = useState([]);
  const [scoreHistoryLoading, setScoreHistoryLoading] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  // Risk hesaplama
  const [riskRank, setRiskRank] = useState(
    initialUserRank ? initialUserRank.toString() : ''
  );
  const [riskResult, setRiskResult] = useState(null);

  // Optimistic update ve çift tıklama koruması için state'ler
  const [isTogglingFav, setIsTogglingFav] = useState(false);
  const [isTogglingPref, setIsTogglingPref] = useState(false);

  useEffect(() => {
    loadProgramDetails();
  }, [programId]);

  // İlk yüklemede otomatik risk hesapla
  useEffect(() => {
    if (program && initialUserRank) {
      calculateRisk(initialUserRank);
    }
  }, [program, initialUserRank]);

  const loadProgramDetails = async () => {
    try {
      setLoading(true);
      const data = await getProgramById(programId);
      setProgram(data);

      // Favori ve tercih durumunu kontrol et
      const [favStatus, prefStatus] = await Promise.all([
        isFavorite(programId),
        isInPreferenceList(programId),
      ]);
      setIsFav(favStatus);
      setIsInPref(prefStatus);

      // Maaş bilgisi yükle
      if (data?.base_name) {
        setSalaryLoading(true);
        try {
          const salary = await getSalaryByDepartment(data.base_name);
          setSalaryInfo(salary);
        } catch (err) {
          console.error('Maaş bilgisi yüklenirken hata oluştu:', err);
        } finally {
          setSalaryLoading(false);
        }
      }

      // Şehir profili yükle
      if (data?.city && data.city !== '-') {
        setCityLoading(true);
        try {
          const profile = await getCityProfile(data.city);
          setCityProfile(profile);
        } catch (err) {
          console.error('Şehir profili yüklenemedi:', err);
        } finally {
          setCityLoading(false);
        }
      } else {
        setCityProfile(null);
      }

      // Puan geçmişi yükle
      if (data?.id) {
        setScoreHistoryLoading(true);
        try {
          const history = await getProgramScoreHistory(data.id);
          setScoreHistory(history || []);
        } catch (err) {
          console.error('Puan geçmişi yüklenemedi:', err);
          setScoreHistory([]);
        } finally {
          setScoreHistoryLoading(false);
        }
      }
    } catch (error) {
      console.error('Program detayları yüklenemedi:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateRisk = useCallback(
    (rank) => {
      const rankToParse = rank !== undefined && rank !== null ? rank : riskRank;
      const parsedRank = parseInt(rankToParse, 10);
      if (!parsedRank || parsedRank <= 0) {
        Alert.alert('Hata', 'Lütfen geçerli bir sıralama girin.');
        return;
      }
      if (!program?.success_rank || program?.data_status === 'no_placement') {
        Alert.alert('Bilgi', 'Bu program için başarı sırası bilgisi mevcut değil.');
        return;
      }
      const chanceStr = calculatePlacementChance(parsedRank, program.success_rank);
      const chance = parseFloat(chanceStr);
      const color = getPlacementColor(chance);
      const label = getPlacementLabel(chance);
      const emoji = getPlacementEmoji(chance);
      setRiskResult({ chance, chanceStr, color, label, emoji });
    },
    [riskRank, program]
  );

  const handleToggleFavorite = async () => {
    if (isTogglingFav) return;
    setIsTogglingFav(true);
    const previousFav = isFav;

    // Optimistic update: UI'ı anında güncelle
    setIsFav(!previousFav);

    try {
      if (previousFav) {
        await removeFromFavorites(programId);
        Alert.alert('Bilgi', 'Favorilerden çıkarıldı.');
      } else {
        await addToFavorites(programId);
        Alert.alert('Başarılı', 'Favorilere eklendi! ⭐');
      }
    } catch (error) {
      console.error('Favori işlemi hatası:', error);
      // Hata durumunda eski duruma geri dön
      setIsFav(previousFav);
    } finally {
      setIsTogglingFav(false);
    }
  };

  const handleTogglePreference = async () => {
    if (isTogglingPref) return;
    setIsTogglingPref(true);
    const previousPref = isInPref;

    // Optimistic update: UI'ı anında güncelle
    setIsInPref(!previousPref);

    try {
      if (previousPref) {
        await removeFromPreferenceList(programId);
        Alert.alert('Bilgi', 'Tercih listesinden çıkarıldı.');
      } else {
        await addToPreferenceList(programId);
        Alert.alert('Başarılı', 'Tercih listesine eklendi! 📋');
      }
    } catch (error) {
      console.error('Tercih listesi işlemi hatası:', error);
      // Hata durumunda eski duruma geri dön
      setIsInPref(previousPref);
    } finally {
      setIsTogglingPref(false);
    }
  };

  const formatNumber = (num) => {
    if (!num) return '-';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a73e8" />
        <Text style={styles.loadingText}>Yükleniyor...</Text>
      </View>
    );
  }

  if (!program) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>😔</Text>
        <Text style={styles.errorText}>Program bulunamadı</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Başlık Kartı */}
      <View style={styles.headerCard}>
        <Text style={styles.universityName}>{program.university_name}</Text>
        <Text style={styles.programName}>{program.program_name}</Text>
        <View style={styles.headerBadges}>
          <View style={styles.cityBadge}>
            <Text style={styles.cityBadgeText}>📍 {program.city || '-'}</Text>
          </View>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>
              {program.university_type || 'Devlet'}
            </Text>
          </View>
        </View>
      </View>

      {/* Puan Bilgileri */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>📊 Puan Bilgileri</Text>
        <View style={styles.scoreGrid}>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Puan Türü</Text>
            <Text style={styles.scoreValue}>{program.score_type || '-'}</Text>
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Son Yerleşme Taban Puanı</Text>
            <Text style={[styles.scoreValue, styles.scoreHighlight, program.data_status === 'no_placement' && { color: '#9e9e9e', fontStyle: 'italic' }]}>
              {program.data_status === 'no_placement' ? 'Veri yok' : (program.base_score ? program.base_score.toFixed(3) : '-')}
            </Text>
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Son Yerleşme Başarı Sırası</Text>
            <Text style={[styles.scoreValue, styles.rankHighlight, program.data_status === 'no_placement' && { color: '#9e9e9e', fontStyle: 'italic' }]}>
              {program.data_status === 'no_placement' ? 'Veri yok' : formatNumber(program.success_rank)}
            </Text>
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Güncel Kontenjan</Text>
            <Text style={styles.scoreValue}>{program.quota || '-'}</Text>
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>En Yüksek Puan</Text>
            <Text style={styles.scoreValue}>
              {program.max_score ? program.max_score.toFixed(3) : '-'}
            </Text>
          </View>
          <View style={styles.scoreItem}>
            <Text style={styles.scoreLabel}>Yıl</Text>
            <Text style={styles.scoreValue}>{program.year || '-'}</Text>
          </View>
        </View>
        {program.data_status === 'no_placement' && (
          <View style={styles.noPlacementNote}>
            <Text style={styles.noPlacementNoteText}>
              Bu program için önceki yıl yerleşme verisi oluşmamış veya kaynakta bulunmamış olabilir.
            </Text>
          </View>
        )}
      </View>

      {/* Program Bilgileri */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>🎓 Program Bilgileri</Text>
        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Öğretim Türü</Text>
            <Text style={styles.infoValue}>
              {program.education_type || '-'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Dil</Text>
            <Text style={styles.infoValue}>{program.language || 'Türkçe'}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Burs Türü</Text>
            <Text style={styles.infoValue}>
              {program.scholarship_type || '-'}
            </Text>
          </View>
        </View>
      </View>

      {/* Yıllara Göre Puan / Sıralama */}
      {scoreHistoryLoading ? (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>📈 Yıllara Göre Puan / Sıralama</Text>
          <ActivityIndicator
            size="small"
            color="#1a73e8"
            style={{ marginVertical: 16 }}
          />
        </View>
      ) : scoreHistory.length > 0 ? (
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>📈 Yıllara Göre Puan / Sıralama</Text>
          {/* Tablo Başlığı */}
          <View style={styles.historyTableHeader}>
            <Text style={[styles.historyHeaderCell, styles.historyYearCell]}>Yıl</Text>
            <Text style={[styles.historyHeaderCell, styles.historyQuotaCell]}>Kont.</Text>
            <Text style={[styles.historyHeaderCell, styles.historyScoreCell]}>Taban Puan</Text>
            <Text style={[styles.historyHeaderCell, styles.historyRankCell]}>Başarı Sırası</Text>
          </View>
          {/* Tablo Satırları */}
          {scoreHistory.map((item, index) => (
            <View
              key={item.year || index}
              style={[
                styles.historyTableRow,
                index % 2 === 0 && styles.historyTableRowEven,
                index === scoreHistory.length - 1 && styles.historyTableRowLast,
              ]}
            >
              <Text style={[styles.historyCell, styles.historyYearCell, styles.historyCellBold]}>
                {item.year}
              </Text>
              <Text style={[styles.historyCell, styles.historyQuotaCell]}>
                {item.quota != null ? item.quota : 'Veri yok'}
              </Text>
              <Text style={[styles.historyCell, styles.historyScoreCell, item.base_score != null && styles.historyScoreHighlight]}>
                {item.base_score != null ? item.base_score.toFixed(4) : 'Veri yok'}
              </Text>
              <Text style={[styles.historyCell, styles.historyRankCell, item.success_rank != null && styles.historyRankHighlight]}>
                {item.success_rank != null ? formatNumber(item.success_rank) : 'Veri yok'}
              </Text>
            </View>
          ))}
          <Text style={styles.historyDisclaimer}>
            Veriler YÖK Atlas kaynaklı geçmiş yerleşme sonuçlarına göre gösterilmektedir.
          </Text>
        </View>
      ) : null}

      {/* Yerleşme İhtimali Hesaplayıcı */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>🎯 Yerleşme İhtimali</Text>
        <Text style={styles.riskDescription}>
          YKS başarı sıranızı girerek bu programa yerleşme ihtimalinizi öğrenin.
        </Text>
        <View style={styles.riskInputRow}>
          <TextInput
            style={styles.riskInput}
            placeholder="Sıralama girin"
            placeholderTextColor="#adb5bd"
            keyboardType="number-pad"
            value={riskRank}
            onChangeText={setRiskRank}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={styles.riskButton}
            onPress={() => calculateRisk()}
            activeOpacity={0.8}
          >
            <Text style={styles.riskButtonText}>Hesapla</Text>
          </TouchableOpacity>
        </View>

        {riskResult && (
          <View
            style={[
              styles.riskResultCard,
              { borderLeftColor: riskResult.color },
            ]}
          >
            <View style={styles.riskResultHeader}>
              <Text style={styles.riskEmoji}>
                {riskResult.emoji}
              </Text>
              <Text
                style={[styles.riskResultTitle, { color: riskResult.color }]}
              >
                Yerleşme İhtimali: %{riskResult.chanceStr}
              </Text>
            </View>
            <Text style={[styles.placementLabel, { color: riskResult.color }]}>
              {riskResult.label}
            </Text>
            {/* İlerleme Çubuğu */}
            <View style={styles.progressBarContainer}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(riskResult.chance, 100)}%`,
                    backgroundColor: riskResult.color,
                  },
                ]}
              />
            </View>
          </View>
        )}
      </View>

      {/* Maaş Tahmini */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>💰 Maaş Tahmini</Text>
        {salaryLoading ? (
          <ActivityIndicator
            size="small"
            color="#1a73e8"
            style={{ marginVertical: 16 }}
          />
        ) : salaryInfo && salaryInfo.avgSalary ? (
          <View>
            <View style={styles.salaryHeader}>
              <Text style={styles.salaryGroupName}>
                {salaryInfo.careerGroupName}
              </Text>
              <View
                style={[
                  styles.confidenceBadge,
                  {
                    backgroundColor:
                      getConfidenceColor(salaryInfo.confidenceLevel) + '20',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.confidenceText,
                    {
                      color: getConfidenceColor(salaryInfo.confidenceLevel),
                    },
                  ]}
                >
                  Güven: {salaryInfo.confidenceLevel}
                </Text>
              </View>
            </View>

            <View style={styles.salaryGrid}>
              <View style={styles.salaryItem}>
                <Text style={styles.salaryLabel}>Minimum</Text>
                <Text style={styles.salaryValue}>
                  {formatSalary(salaryInfo.avgMinSalary)}
                </Text>
              </View>
              <View style={[styles.salaryItem, styles.salaryItemHighlight]}>
                <Text style={styles.salaryLabel}>Ortalama</Text>
                <Text style={[styles.salaryValue, styles.salaryValueHighlight]}>
                  {formatSalary(salaryInfo.avgSalary)}
                </Text>
              </View>
              <View style={styles.salaryItem}>
                <Text style={styles.salaryLabel}>Maksimum</Text>
                <Text style={styles.salaryValue}>
                  {formatSalary(salaryInfo.avgMaxSalary)}
                </Text>
              </View>
            </View>

            {/* Çalışma Alanı Bilgisi */}
            {salaryInfo.workArea ? (
              <View style={styles.jobsList}>
                <Text style={styles.jobsListTitle}>📋 Çalışma Alanları:</Text>
                <Text style={styles.workAreaText}>{salaryInfo.workArea}</Text>
              </View>
            ) : null}

            {/* Eski sistemden gelen pozisyonlar (varsa) */}
            {salaryInfo.jobs && salaryInfo.jobs.length > 0 && (
              <View style={styles.jobsList}>
                <Text style={styles.jobsListTitle}>İlgili Pozisyonlar:</Text>
                {salaryInfo.jobs.slice(0, 5).map((job, index) => (
                  <View key={index} style={styles.jobItem}>
                    <Text style={styles.jobTitle}>{job.title}</Text>
                    <Text style={styles.jobSalary}>
                      {formatSalary(job.avgSalary)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.noSalaryInfo}>
            <Text style={styles.noSalaryIcon}>📭</Text>
            <Text style={styles.noSalaryText}>
              Bu bölüm için maaş verisi bulunamadı.
            </Text>
          </View>
        )}
      </View>

      {/* Şehir Analizi */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>🏙️ Şehir Analizi</Text>
        {cityLoading ? (
          <ActivityIndicator
            size="small"
            color="#1a73e8"
            style={{ marginVertical: 16 }}
          />
        ) : (!program.city || program.city === '-') ? (
          <View style={styles.noCityInfo}>
            <Text style={styles.noCityIcon}>🏙️</Text>
            <Text style={styles.noCityText}>
              Bu program için şehir analizi bulunamadı.
            </Text>
          </View>
        ) : cityProfile ? (
          <View>
            <View style={styles.cityInfoGrid}>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>Şehir Bilgisi</Text>
                <Text style={styles.cityInfoValue}>{toTurkishTitleCase(cityProfile.city_name)}</Text>
              </View>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>Yaşam Maliyeti</Text>
                <Text style={styles.cityInfoValue}>{cityProfile.cost_level || '-'}</Text>
              </View>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>Kira Seviyesi</Text>
                <Text style={styles.cityInfoValue}>{cityProfile.rent_level || '-'}</Text>
              </View>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>Ulaşım</Text>
                <Text style={[styles.cityInfoValue, { flex: 1, textAlign: 'right' }]}>
                  {cityProfile.transportation || '-'}
                </Text>
              </View>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>Öğrenci Hayatı</Text>
                <Text style={styles.cityInfoValue}>{cityProfile.student_life_level || '-'}</Text>
              </View>
              <View style={styles.cityInfoRow}>
                <Text style={styles.cityInfoLabel}>İklim</Text>
                <Text style={styles.cityInfoValue}>{cityProfile.climate || '-'}</Text>
              </View>
            </View>

            {cityProfile.summary ? (
              <View style={styles.citySummaryContainer}>
                <Text
                  style={styles.citySummaryText}
                  numberOfLines={summaryExpanded ? undefined : 3}
                >
                  {cityProfile.summary}
                </Text>
                <TouchableOpacity
                  onPress={() => setSummaryExpanded(!summaryExpanded)}
                  activeOpacity={0.7}
                  style={styles.citySummaryToggle}
                >
                  <Text style={styles.citySummaryToggleText}>
                    {summaryExpanded ? 'Daha Az Göster' : 'Devamını Oku'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {cityProfile.updated_year ? (
              <Text style={styles.cityUpdatedText}>
                Güncelleme: {cityProfile.updated_year}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.noCityInfo}>
            <Text style={styles.noCityIcon}>🏙️</Text>
            <Text style={styles.noCityText}>
              Bu şehir için detaylı analiz henüz eklenmedi.
            </Text>
          </View>
        )}
      </View>



      {/* Eylem Butonları */}
      <View style={styles.actionsSection}>
        <TouchableOpacity
          style={[styles.actionButton, isFav ? styles.actionButtonActive : styles.actionButtonFav]}
          onPress={handleToggleFavorite}
          activeOpacity={0.8}
        >
          <Text style={styles.actionButtonIcon}>{isFav ? '★' : '☆'}</Text>
          <Text style={[styles.actionButtonText, isFav && styles.actionButtonTextActive]}>
            {isFav ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, isInPref ? styles.actionButtonActive : styles.actionButtonPref]}
          onPress={handleTogglePreference}
          activeOpacity={0.8}
        >
          <Text style={styles.actionButtonIcon}>{isInPref ? '✓' : '+'}</Text>
          <Text style={[styles.actionButtonText, isInPref && styles.actionButtonTextActive]}>
            {isInPref ? 'Tercihlerden Çıkar' : 'Tercih Listeme Ekle'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  contentContainer: {
    paddingBottom: 32,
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 16,
    color: '#6c757d',
  },
  // Başlık Kartı
  headerCard: {
    backgroundColor: '#1a73e8',
    padding: 24,
    paddingTop: 20,
    paddingBottom: 24,
  },
  universityName: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
    marginBottom: 6,
  },
  programName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 28,
    marginBottom: 12,
  },
  headerBadges: {
    flexDirection: 'row',
    gap: 8,
  },
  cityBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  cityBadgeText: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '500',
  },
  typeBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  typeBadgeText: {
    fontSize: 13,
    color: '#ffffff',
    fontWeight: '500',
  },
  // Bölüm Kartları
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginTop: 16,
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
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 14,
  },
  // Puan Grid
  scoreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 1,
  },
  scoreItem: {
    width: '48%',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    marginRight: '2%',
  },
  scoreLabel: {
    fontSize: 12,
    color: '#6c757d',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  scoreHighlight: {
    color: '#1a73e8',
  },
  rankHighlight: {
    color: '#667eea',
  },
  // Veri Yok Notu
  noPlacementNote: {
    backgroundColor: '#fff8e1',
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#ffecb3',
  },
  noPlacementNoteText: {
    fontSize: 13,
    color: '#f57f17',
    lineHeight: 19,
    fontStyle: 'italic',
  },
  // Bilgi Listesi
  infoList: {
    gap: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6c757d',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  // Risk Hesaplayıcı
  riskDescription: {
    fontSize: 13,
    color: '#6c757d',
    marginBottom: 14,
    lineHeight: 18,
  },
  riskInputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  riskInput: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a2e',
    borderWidth: 2,
    borderColor: '#e9ecef',
  },
  riskButton: {
    backgroundColor: '#1a73e8',
    borderRadius: 12,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  riskButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  riskResultCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    marginTop: 14,
    borderLeftWidth: 4,
  },
  riskResultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  riskEmoji: {
    fontSize: 20,
    marginRight: 8,
  },
  riskResultTitle: {
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
  },
  placementLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  progressBarContainer: {
    height: 10,
    backgroundColor: '#e9ecef',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  // Maaş
  salaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  salaryGroupName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
    flex: 1,
  },
  confidenceBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  salaryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  salaryItem: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  salaryItemHighlight: {
    backgroundColor: '#e8f0fe',
  },
  salaryLabel: {
    fontSize: 11,
    color: '#6c757d',
    marginBottom: 4,
  },
  salaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  salaryValueHighlight: {
    color: '#1a73e8',
  },
  jobsList: {
    marginTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    paddingTop: 12,
  },
  jobsListTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6c757d',
    marginBottom: 8,
  },
  jobItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8f9fa',
  },
  jobTitle: {
    fontSize: 13,
    color: '#1a1a2e',
    flex: 1,
    marginRight: 8,
  },
  jobSalary: {
    fontSize: 13,
    fontWeight: '600',
    color: '#667eea',
  },
  noSalaryInfo: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  noSalaryIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  noSalaryText: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
  },
  workAreaText: {
    fontSize: 13,
    color: '#495057',
    lineHeight: 20,
    marginTop: 4,
  },
  // Eylem Butonları
  actionsSection: {
    paddingHorizontal: 16,
    marginTop: 20,
    gap: 10,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    paddingVertical: 15,
    paddingHorizontal: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  actionButtonFav: {
    backgroundColor: '#FFC107',
  },
  actionButtonPref: {
    backgroundColor: '#764ba2',
  },
  actionButtonActive: {
    backgroundColor: '#e9ecef',
  },
  actionButtonIcon: {
    fontSize: 20,
    marginRight: 10,
    color: '#ffffff',
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  actionButtonTextActive: {
    color: '#495057',
  },
  // Şehir Analizi
  cityInfoGrid: {
    gap: 2,
  },
  cityInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  cityInfoLabel: {
    fontSize: 14,
    color: '#6c757d',
  },
  cityInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
    maxWidth: '60%',
  },
  citySummaryContainer: {
    marginTop: 14,
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 14,
  },
  citySummaryText: {
    fontSize: 13,
    color: '#495057',
    lineHeight: 20,
  },
  citySummaryToggle: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  citySummaryToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1a73e8',
  },
  cityUpdatedText: {
    fontSize: 11,
    color: '#adb5bd',
    marginTop: 10,
    textAlign: 'right',
  },
  noCityInfo: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  noCityIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  noCityText: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
  },
  // Yıllara Göre Puan / Sıralama Tablosu
  historyTableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1a73e8',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    marginBottom: 2,
  },
  historyHeaderCell: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
  },
  historyTableRow: {
    flexDirection: 'row',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  historyTableRowEven: {
    backgroundColor: '#f8f9fa',
  },
  historyTableRowLast: {
    borderBottomWidth: 0,
  },
  historyCell: {
    fontSize: 13,
    color: '#495057',
    textAlign: 'center',
  },
  historyCellBold: {
    fontWeight: '700',
    color: '#1a1a2e',
  },
  historyYearCell: {
    flex: 1,
  },
  historyQuotaCell: {
    flex: 1,
  },
  historyScoreCell: {
    flex: 1.5,
  },
  historyRankCell: {
    flex: 1.5,
  },
  historyScoreHighlight: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  historyRankHighlight: {
    color: '#667eea',
    fontWeight: '600',
  },
  historyDisclaimer: {
    fontSize: 11,
    color: '#adb5bd',
    marginTop: 12,
    lineHeight: 16,
    fontStyle: 'italic',
  },
});
