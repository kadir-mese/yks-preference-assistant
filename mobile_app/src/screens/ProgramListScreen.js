/**
 * Program Listesi Ekranı
 * Üniversite programlarını arama, filtreleme ve listeleme
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Keyboard,
  RefreshControl,
  Modal,
  ScrollView,
  useWindowDimensions,
  KeyboardAvoidingView,
} from 'react-native';
import {
  searchPrograms,
  getAllCities,
  getAllScoreTypes,
  filterPrograms,
  getAllDepartments,
  getAllUniversities,
  getAllEducationTypes,
  getAllScholarshipTypes,
  getAllUniversityTypes,
} from '../services/programService';
import { calculatePlacementChance, getPlacementColor, getPlacementEmoji, getPlacementCategory } from '../utils/riskCalculator';

const SORT_OPTIONS = [
  { key: 'rank_asc', label: 'Sıralama (Düşükten Yükseğe)' },
  { key: 'rank_desc', label: 'Sıralama (Yüksekten Düşüğe)' },
  { key: 'score_desc', label: 'Taban Puan (Yüksekten Düşüğe)' },
  { key: 'score_asc', label: 'Taban Puan (Düşükten Yükseğe)' },
  { key: 'name_asc', label: 'İsim (A-Z)' },
];

export default function ProgramListScreen({ navigation, route }) {
  const userRank = route.params?.userRank || null;
  const initialScoreType = route.params?.scoreType || null;

  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Ana Filtre State'leri (Sorgularda kullanılacak)
  const [selectedCity, setSelectedCity] = useState(null);
  const [selectedScoreType, setSelectedScoreType] = useState(initialScoreType);
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [selectedUniversity, setSelectedUniversity] = useState(null);
  const [selectedDegreeType, setSelectedDegreeType] = useState(null); // 'Lisans', 'Ön Lisans', null
  const [selectedUniversityType, setSelectedUniversityType] = useState(null); // 'Devlet', 'Vakıf', null
  const [selectedScholarshipType, setSelectedScholarshipType] = useState(null);
  const [selectedEducationType, setSelectedEducationType] = useState(null);
  const [programCode, setProgramCode] = useState('');
  const [minRank, setMinRank] = useState('');
  const [maxRank, setMaxRank] = useState('');

  // TextInput'lar için Anlık Değer State'leri (Girdi esnasında sorgu kasmaması için)
  const [programCodeInput, setProgramCodeInput] = useState('');
  const [minRankInput, setMinRankInput] = useState('');
  const [maxRankInput, setMaxRankInput] = useState('');

  const [sortBy, setSortBy] = useState('rank_asc');
  const [filterByRank, setFilterByRank] = useState(!!userRank);

  // Veritabanı Seçenekleri (Dropdown listeleri için)
  const [cities, setCities] = useState([]);
  const [scoreTypes, setScoreTypes] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [universities, setUniversities] = useState([]);
  const [educationTypes, setEducationTypes] = useState([]);
  const [scholarshipTypes, setScholarshipTypes] = useState([]);
  const [universityTypes, setUniversityTypes] = useState([]);

  // Modal Kontrolleri
  const [showCityModal, setShowCityModal] = useState(false);
  const [showDepartmentModal, setShowDepartmentModal] = useState(false);
  const [showUniversityModal, setShowUniversityModal] = useState(false);
  const [showSortModal, setShowSortModal] = useState(false);
  const [showScoreTypeModal, setShowScoreTypeModal] = useState(false);

  // Seçim Modalları Arama Filtreleri
  const [citySearchQuery, setCitySearchQuery] = useState('');
  const [deptSearchQuery, setDeptSearchQuery] = useState('');
  const [uniSearchQuery, setUniSearchQuery] = useState('');

  // Modal ve Geçici Gelişmiş Filtre State'leri
  const [showAdvancedModal, setShowAdvancedModal] = useState(false);
  const [tempUniversity, setTempUniversity] = useState(null);
  const [tempDegreeType, setTempDegreeType] = useState(null);
  const [tempUniversityType, setTempUniversityType] = useState(null);
  const [tempScholarshipType, setTempScholarshipType] = useState(null);
  const [tempEducationType, setTempEducationType] = useState(null);
  const [tempProgramCode, setTempProgramCode] = useState('');
  const [tempMinRank, setTempMinRank] = useState('');
  const [tempMaxRank, setTempMaxRank] = useState('');

  // Başlangıçta filtre seçeneklerini yükle
  useEffect(() => {
    loadFilterData();
    loadPrograms();
  }, []);

  // Şehir veya puan türü değiştiğinde bölüm listesini güncelle
  useEffect(() => {
    const updateDepartments = async () => {
      try {
        const departmentsData = await getAllDepartments({
          city: selectedCity,
          scoreType: selectedScoreType,
        });
        setDepartments(departmentsData);
      } catch (error) {
        console.error('Bölümler güncellenemedi:', error);
      }
    };
    updateDepartments();
  }, [selectedCity, selectedScoreType]);

  // Ana filtreler değiştiğinde programları yeniden çek
  useEffect(() => {
    loadPrograms();
  }, [
    selectedCity,
    selectedScoreType,
    selectedDepartment,
    selectedUniversity,
    selectedDegreeType,
    selectedUniversityType,
    selectedScholarshipType,
    selectedEducationType,
    programCode,
    minRank,
    maxRank,
  ]);

  const loadFilterData = async () => {
    try {
      const [
        citiesData,
        scoreTypesData,
        departmentsData,
        universitiesData,
        educationTypesData,
        scholarshipTypesData,
        universityTypesData,
      ] = await Promise.all([
        getAllCities(),
        getAllScoreTypes(),
        getAllDepartments({ city: selectedCity, scoreType: selectedScoreType }),
        getAllUniversities(),
        getAllEducationTypes(),
        getAllScholarshipTypes(),
        getAllUniversityTypes(),
      ]);
      setCities(citiesData);
      setScoreTypes(scoreTypesData);
      setDepartments(departmentsData);
      setUniversities(universitiesData);
      setEducationTypes(educationTypesData);
      setScholarshipTypes(scholarshipTypesData);
      setUniversityTypes(universityTypesData);
    } catch (error) {
      console.error('Filtre verileri yüklenemedi:', error);
    }
  };

  const loadPrograms = async () => {
    try {
      setLoading(true);
      const data = await filterPrograms({
        city: selectedCity,
        scoreType: selectedScoreType,
        department: selectedDepartment,
        universityId: selectedUniversity?.id,
        degreeType: selectedDegreeType,
        universityType: selectedUniversityType,
        scholarshipType: selectedScholarshipType,
        educationType: selectedEducationType,
        programCode: programCode,
        minRank: minRank,
        maxRank: maxRank,
      });
      setPrograms(data);
    } catch (error) {
      console.error('Programlar yüklenemedi:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = useCallback(async (query) => {
    setSearchQuery(query);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPrograms();
    setRefreshing(false);
  }, [
    selectedCity,
    selectedScoreType,
    selectedDepartment,
    selectedUniversity,
    selectedDegreeType,
    selectedUniversityType,
    selectedScholarshipType,
    selectedEducationType,
    programCode,
    minRank,
    maxRank,
  ]);

  // Aktif filtre sayısı
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCity) count++;
    if (selectedScoreType) count++;
    if (selectedDepartment) count++;
    if (selectedUniversity) count++;
    if (selectedDegreeType) count++;
    if (selectedUniversityType) count++;
    if (selectedScholarshipType) count++;
    if (selectedEducationType) count++;
    if (programCode) count++;
    if (minRank) count++;
    if (maxRank) count++;
    return count;
  }, [
    selectedCity,
    selectedScoreType,
    selectedDepartment,
    selectedUniversity,
    selectedDegreeType,
    selectedUniversityType,
    selectedScholarshipType,
    selectedEducationType,
    programCode,
    minRank,
    maxRank,
  ]);

  const isAdvancedFilterActive = activeFilterCount > 0;

  // Tüm filtreleri temizleme
  const clearAllFilters = () => {
    setSelectedCity(null);
    setSelectedScoreType(null);
    setSelectedDepartment(null);
    setSelectedUniversity(null);
    setSelectedDegreeType(null);
    setSelectedUniversityType(null);
    setSelectedScholarshipType(null);
    setSelectedEducationType(null);
    setProgramCode('');
    setMinRank('');
    setMaxRank('');

    // Yerel TextInput girdilerini de temizle
    setProgramCodeInput('');
    setMinRankInput('');
    setMaxRankInput('');
  };

  // Gelişmiş Filtre Modal Eylemleri
  const openAdvancedFilters = () => {
    setTempUniversity(selectedUniversity);
    setTempDegreeType(selectedDegreeType);
    setTempUniversityType(selectedUniversityType);
    setTempScholarshipType(selectedScholarshipType);
    setTempEducationType(selectedEducationType);
    setTempProgramCode(programCode);
    setTempMinRank(minRank);
    setTempMaxRank(maxRank);
    setShowAdvancedModal(true);
  };

  const applyAdvancedFilters = () => {
    setSelectedUniversity(tempUniversity);
    setSelectedDegreeType(tempDegreeType);
    setSelectedUniversityType(tempUniversityType);
    setSelectedScholarshipType(tempScholarshipType);
    setSelectedEducationType(tempEducationType);
    setProgramCode(tempProgramCode);
    setMinRank(tempMinRank);
    setMaxRank(tempMaxRank);
    setShowAdvancedModal(false);
  };

  const clearAdvancedFilters = () => {
    setTempUniversity(null);
    setTempDegreeType(null);
    setTempUniversityType(null);
    setTempScholarshipType(null);
    setTempEducationType(null);
    setTempProgramCode('');
    setTempMinRank('');
    setTempMaxRank('');
  };

  // Arama ve sıralama uygulanmış liste
  const filteredAndSortedPrograms = useMemo(() => {
    let result = [...programs];

    // Metin araması
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          (p.program_name && p.program_name.toLowerCase().includes(query)) ||
          (p.university_name && p.university_name.toLowerCase().includes(query)) ||
          (p.city && p.city.toLowerCase().includes(query))
      );
    }

    // Sıralamama uygun filtresi
    if (userRank && filterByRank) {
      result = result.filter(
        (p) =>
          p.success_rank &&
          p.success_rank >= userRank * 0.5 &&
          p.success_rank <= userRank * 1.5
      );
    }

    // Sıralama
    result.sort((a, b) => {
      switch (sortBy) {
        case 'rank_asc':
          return (a.success_rank || 999999) - (b.success_rank || 999999);
        case 'rank_desc':
          return (b.success_rank || 0) - (a.success_rank || 0);
        case 'score_desc':
          return (b.base_score || 0) - (a.base_score || 0);
        case 'score_asc':
          return (a.base_score || 0) - (b.base_score || 0);
        case 'name_asc':
          return (a.program_name || '').localeCompare(b.program_name || '', 'tr');
        default:
          return 0;
      }
    });

    return result;
  }, [programs, searchQuery, sortBy, filterByRank, userRank]);

  const getRiskInfo = useCallback(
    (successRank, dataStatus) => {
      if (dataStatus === 'no_placement') {
        return { text: '⚪ Veri Yok', color: '#9e9e9e', chance: 0 };
      }
      if (!userRank || !successRank) return null;
      const chanceStr = calculatePlacementChance(userRank, successRank);
      const chance = parseFloat(chanceStr);
      const color = getPlacementColor(chance);
      const emoji = getPlacementEmoji(chance);
      const category = getPlacementCategory(chance);

      return {
        text: `${emoji} ${category}`,
        color,
        chance,
      };
    },
    [userRank]
  );

  const getScholarshipBadgeDetails = useCallback((uniType, scholarshipType) => {
    if (uniType === 'Devlet') {
      return {
        label: 'Devlet / Ücretsiz',
        bgColor: '#f0fdf4',
        textColor: '#15803d',
      };
    }
    const type = scholarshipType || 'Yok';
    if (type === 'Burslu') {
      return {
        label: 'Burslu',
        bgColor: '#f0fdf4',
        textColor: '#15803d',
      };
    } else if (type === '%50 İndirimli') {
      return {
        label: '%50 İndirimli',
        bgColor: '#fef3c7',
        textColor: '#d97706',
      };
    } else if (type === '%25 İndirimli') {
      return {
        label: '%25 İndirimli',
        bgColor: '#fef3c7',
        textColor: '#d97706',
      };
    } else if (type === '%75 İndirimli') {
      return {
        label: '%75 İndirimli',
        bgColor: '#e0f2fe',
        textColor: '#0369a1',
      };
    } else {
      return {
        label: 'Ücretli',
        bgColor: '#f1f5f9',
        textColor: '#475569',
      };
    }
  }, []);

  const formatNumber = (num) => {
    if (!num) return '-';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const renderProgramItem = useCallback(
    ({ item }) => {
      const riskInfo = getRiskInfo(item.success_rank, item.data_status);
      const isNoPlacement = item.data_status === 'no_placement';
      const badgeDetails = getScholarshipBadgeDetails(item.university_type, item.scholarship_type);

      return (
        <TouchableOpacity
          style={styles.programCard}
          onPress={() =>
            navigation.navigate('ProgramDetail', {
              programId: item.id,
              userRank: userRank,
            })
          }
          activeOpacity={0.7}
        >
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              {riskInfo && (
                <View style={styles.riskLabelContainer}>
                  <Text style={[styles.riskLabelText, { color: riskInfo.color }]}>
                    {riskInfo.text}
                  </Text>
                  {riskInfo.chance > 0 && (
                    <View style={styles.miniProgressBarContainer}>
                      <View
                        style={[
                          styles.miniProgressBarFill,
                          {
                            width: `${Math.min(riskInfo.chance, 100)}%`,
                            backgroundColor: riskInfo.color,
                          },
                        ]}
                      />
                    </View>
                  )}
                </View>
              )}
              <Text style={styles.universityName} numberOfLines={1}>
                {item.university_name || 'Bilinmiyor'}
              </Text>
            </View>
            <View style={styles.scoreTypeBadge}>
              <Text style={styles.scoreTypeText}>{item.score_type || '-'}</Text>
            </View>
          </View>

          <Text style={styles.programName} numberOfLines={2}>
            {item.program_name || 'Bilinmiyor'}
          </Text>

          <View style={styles.cardDetails}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>📍 Şehir</Text>
              <Text style={styles.detailValue}>{item.city || '-'}</Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>📊 Son Taban Puan</Text>
              <Text style={[styles.detailValue, isNoPlacement && { color: '#9e9e9e', fontStyle: 'italic' }]}>
                {isNoPlacement ? 'Veri yok' : (item.base_score ? item.base_score.toFixed(2) : '-')}
              </Text>
            </View>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>🏆 Son Sıralama</Text>
              <Text style={[styles.detailValue, isNoPlacement && { color: '#9e9e9e', fontStyle: 'italic' }]}>
                {isNoPlacement ? 'Veri yok' : formatNumber(item.success_rank)}
              </Text>
            </View>
          </View>

          <View style={styles.cardFooter}>
            {badgeDetails && (
              <View style={[styles.scholarshipBadge, { backgroundColor: badgeDetails.bgColor }]}>
                <Text style={[styles.scholarshipText, { color: badgeDetails.textColor }]}>
                  {badgeDetails.label}
                </Text>
              </View>
            )}
            <Text style={styles.quotaText}>
              Güncel Kontenjan: {item.quota || '-'}
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [getRiskInfo, getScholarshipBadgeDetails, navigation, userRank]
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>🔍</Text>
      <Text style={styles.emptyTitle}>Program Bulunamadı</Text>
      <Text style={styles.emptySubtitle}>
        Arama kriterlerinize uygun program bulunamadı. Filtreleri değiştirmeyi
        deneyin.
      </Text>
    </View>
  );

  const keyExtractor = useCallback((item) => item.id?.toString(), []);

  // Seçim modalları için arama filtreleme mantığı
  const filteredCities = useMemo(() => {
    if (!citySearchQuery.trim()) return cities;
    return cities.filter((c) => c.toLowerCase().includes(citySearchQuery.toLowerCase().trim()));
  }, [cities, citySearchQuery]);

  const filteredDepartments = useMemo(() => {
    if (!deptSearchQuery.trim()) return departments;
    return departments.filter((d) => d.toLowerCase().includes(deptSearchQuery.toLowerCase().trim()));
  }, [departments, deptSearchQuery]);

  const filteredUniversities = useMemo(() => {
    if (!uniSearchQuery.trim()) return universities;
    return universities.filter((u) => u.name.toLowerCase().includes(uniSearchQuery.toLowerCase().trim()));
  }, [universities, uniSearchQuery]);

  // Seçim işleyicileri
  const handleSelectCity = (city) => {
    setSelectedCity(city);
    setShowCityModal(false);
    setCitySearchQuery('');
  };

  const handleSelectDepartment = (dept) => {
    setSelectedDepartment(dept);
    setShowDepartmentModal(false);
    setDeptSearchQuery('');
  };

  const handleSelectUniversity = (uni) => {
    Keyboard.dismiss();
    setTempUniversity(uni);
    setShowUniversityModal(false);
    setUniSearchQuery('');
    setShowAdvancedModal(true);
  };

  const { width: screenWidth } = useWindowDimensions();
  const isDesktop = screenWidth >= 768;

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (selectedUniversity) count++;
    if (selectedDegreeType) count++;
    if (selectedUniversityType) count++;
    if (selectedScholarshipType) count++;
    if (selectedEducationType) count++;
    if (programCode) count++;
    if (minRank) count++;
    if (maxRank) count++;
    return count;
  }, [
    selectedUniversity,
    selectedDegreeType,
    selectedUniversityType,
    selectedScholarshipType,
    selectedEducationType,
    programCode,
    minRank,
    maxRank,
  ]);

  const gridContainerStyle = isDesktop ? styles.gridContainerDesktop : styles.gridContainerMobile;
  const gridItemStyle = isDesktop ? styles.gridItemDesktop : styles.gridItemMobile;

  // Custom Dropdown Button Render
  const renderDropdown = (value, placeholder, onPress) => (
    <TouchableOpacity
      style={[styles.gridDropdown, value && styles.gridDropdownActive]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Text style={[styles.gridDropdownText, value && styles.gridDropdownTextFilled]} numberOfLines={1}>
        {value ? (typeof value === 'object' ? value.name : value) : placeholder}
      </Text>
      <Text style={[styles.gridDropdownArrow, value && styles.gridDropdownArrowActive]}>▾</Text>
    </TouchableOpacity>
  );

  // Custom Input Girdisi Render
  const renderInput = (value, placeholder, onChangeText, onEndEditing) => (
    <TextInput
      style={[styles.gridInput, value && styles.gridInputActive]}
      placeholder={placeholder}
      placeholderTextColor="#94a3b8"
      keyboardType="number-pad"
      value={value}
      onChangeText={onChangeText}
      onEndEditing={onEndEditing}
      returnKeyType="done"
    />
  );

  // Custom Inline Selector Chip Render
  const renderInlineSelector = (label, options, selectedValue, onSelect) => (
    <View style={styles.formGroup}>
      <Text style={styles.formLabel}>{label}</Text>
      <View style={styles.inlineSelectorContainer}>
        <TouchableOpacity
          style={[
            styles.inlineSelectorChip,
            !selectedValue && styles.inlineSelectorChipActive
          ]}
          onPress={() => onSelect(null)}
          activeOpacity={0.7}
        >
          <Text style={[styles.inlineSelectorChipText, !selectedValue && styles.inlineSelectorChipTextActive]}>
            Tümü
          </Text>
        </TouchableOpacity>
        {options.map((option) => {
          const optionLabel = typeof option === 'object' ? option.label : option;
          const optionValue = typeof option === 'object' ? option.value : option;
          const isActive = selectedValue === optionValue;
          return (
            <TouchableOpacity
              key={optionValue}
              style={[
                styles.inlineSelectorChip,
                isActive && styles.inlineSelectorChipActive
              ]}
              onPress={() => onSelect(optionValue)}
              activeOpacity={0.7}
            >
              <Text style={[styles.inlineSelectorChipText, isActive && styles.inlineSelectorChipTextActive]}>
                {optionLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  // Reusable Simple Modal for Dropdowns
  const renderSimpleSelectModal = (visible, setVisible, title, options, selectedValue, onSelect) => (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setVisible(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity onPress={() => setVisible(false)}>
              <Text style={styles.modalCloseButton}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalList}>
            <TouchableOpacity
              style={[
                styles.modalItem,
                !selectedValue && styles.modalItemActive
              ]}
              onPress={() => {
                onSelect(null);
                setVisible(false);
              }}
            >
              <Text style={[styles.modalItemText, !selectedValue && styles.modalItemTextActive]}>
                Tümü (Hepsi)
              </Text>
              {!selectedValue && <Text style={styles.checkMark}>✓</Text>}
            </TouchableOpacity>
            {options.map((option) => {
              const optionLabel = typeof option === 'object' ? option.label : option;
              const optionValue = typeof option === 'object' ? option.value : option;
              const isActive = selectedValue === optionValue;
              return (
                <TouchableOpacity
                  key={optionValue}
                  style={[
                    styles.modalItem,
                    isActive && styles.modalItemActive
                  ]}
                  onPress={() => {
                    onSelect(optionValue);
                    setVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, isActive && styles.modalItemTextActive]}>
                    {optionLabel}
                  </Text>
                  {isActive && <Text style={styles.checkMark}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <View style={styles.container}>
      {/* Birincil Filtre Tablosu (2x2 Izgara) */}
      <View style={styles.mainFilterGrid}>
        {/* Satır 1 */}
        <View style={styles.gridItemPrimary}>
          {renderDropdown(selectedScoreType, 'Puan Türü', () => setShowScoreTypeModal(true))}
        </View>
        <View style={styles.gridItemPrimary}>
          {renderDropdown(selectedDepartment, 'Program (Bölüm) Seç', () => setShowDepartmentModal(true))}
        </View>

        {/* Satır 2 */}
        <View style={styles.gridItemPrimary}>
          {renderDropdown(selectedCity, 'Şehir Seç', () => setShowCityModal(true))}
        </View>
        <View style={styles.gridItemPrimary}>
          <TouchableOpacity
            style={[
              styles.advancedFilterButton,
              activeAdvancedFilterCount > 0 && styles.advancedFilterButtonActive,
            ]}
            onPress={openAdvancedFilters}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.advancedFilterButtonText,
                activeAdvancedFilterCount > 0 && styles.advancedFilterButtonTextActive,
              ]}
              numberOfLines={1}
            >
              Gelişmiş Filtreler {activeAdvancedFilterCount > 0 ? `(${activeAdvancedFilterCount})` : '🎛️'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sonuç Sayısı */}
      <View style={styles.resultCountBar}>
        <Text style={styles.resultCountText}>
          {filteredAndSortedPrograms.length} program bulundu
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {activeFilterCount > 0 && (
            <TouchableOpacity onPress={clearAllFilters} activeOpacity={0.7}>
              <Text style={styles.clearAllLinkText}>✕ Temizle</Text>
            </TouchableOpacity>
          )}
          {userRank && (
            <Text style={styles.rankIndicator}>
              Sıralaman: {formatNumber(userRank)}
            </Text>
          )}
        </View>
      </View>

      {/* Program Listesi */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={styles.loadingText}>Programlar yükleniyor...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAndSortedPrograms}
          renderItem={renderProgramItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={renderEmptyState}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#1a73e8']}
              tintColor="#1a73e8"
            />
          }
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
        />
      )}

      {/* Şehir Seçim Modal (Arama destekli) */}
      <Modal
        visible={showCityModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowCityModal(false);
          setCitySearchQuery('');
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Şehir Seçin</Text>
              <TouchableOpacity onPress={() => {
                setShowCityModal(false);
                setCitySearchQuery('');
              }}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchContainer}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Şehir ara..."
                placeholderTextColor="#adb5bd"
                value={citySearchQuery}
                onChangeText={setCitySearchQuery}
              />
            </View>
            <ScrollView style={styles.modalList}>
              <TouchableOpacity
                style={[
                  styles.modalItem,
                  !selectedCity && styles.modalItemActive,
                ]}
                onPress={() => handleSelectCity(null)}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    !selectedCity && styles.modalItemTextActive,
                  ]}
                >
                  Tüm Şehirler
                </Text>
                {!selectedCity && <Text style={styles.checkMark}>✓</Text>}
              </TouchableOpacity>
              {filteredCities.map((city) => {
                const isActive = selectedCity === city;
                return (
                  <TouchableOpacity
                    key={city}
                    style={[
                      styles.modalItem,
                      isActive && styles.modalItemActive,
                    ]}
                    onPress={() => handleSelectCity(city)}
                  >
                    <Text
                      style={[
                        styles.modalItemText,
                        isActive && styles.modalItemTextActive,
                      ]}
                    >
                      {city}
                    </Text>
                    {isActive && <Text style={styles.checkMark}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Bölüm Seçim Modal (Arama destekli) */}
      <Modal
        visible={showDepartmentModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowDepartmentModal(false);
          setDeptSearchQuery('');
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bölüm Seçin</Text>
              <TouchableOpacity onPress={() => {
                setShowDepartmentModal(false);
                setDeptSearchQuery('');
              }}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchContainer}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Bölüm ara..."
                placeholderTextColor="#adb5bd"
                value={deptSearchQuery}
                onChangeText={setDeptSearchQuery}
              />
            </View>
            <ScrollView style={styles.modalList}>
              <TouchableOpacity
                style={[
                  styles.modalItem,
                  !selectedDepartment && styles.modalItemActive,
                ]}
                onPress={() => handleSelectDepartment(null)}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    !selectedDepartment && styles.modalItemTextActive,
                  ]}
                >
                  Tüm Bölümler
                </Text>
                {!selectedDepartment && <Text style={styles.checkMark}>✓</Text>}
              </TouchableOpacity>
              {filteredDepartments.map((dept) => {
                const isActive = selectedDepartment === dept;
                return (
                  <TouchableOpacity
                    key={dept}
                    style={[
                      styles.modalItem,
                      isActive && styles.modalItemActive,
                    ]}
                    onPress={() => handleSelectDepartment(dept)}
                  >
                    <Text
                      style={[
                        styles.modalItemText,
                        isActive && styles.modalItemTextActive,
                      ]}
                    >
                      {dept}
                    </Text>
                    {isActive && <Text style={styles.checkMark}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Üniversite Seçim Modal (Arama destekli) */}
      <Modal
        visible={showUniversityModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowUniversityModal(false);
          setUniSearchQuery('');
          setShowAdvancedModal(true);
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalContent}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Üniversite Seçin</Text>
              <TouchableOpacity onPress={() => {
                setShowUniversityModal(false);
                setUniSearchQuery('');
                setShowAdvancedModal(true);
              }}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchContainer}>
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Üniversite ara..."
                placeholderTextColor="#adb5bd"
                value={uniSearchQuery}
                onChangeText={setUniSearchQuery}
              />
            </View>
            <ScrollView style={styles.modalList}>
              <TouchableOpacity
                style={[
                  styles.modalItem,
                  !tempUniversity && styles.modalItemActive,
                ]}
                onPress={() => handleSelectUniversity(null)}
              >
                <Text
                  style={[
                    styles.modalItemText,
                    !tempUniversity && styles.modalItemTextActive,
                  ]}
                >
                  Tüm Üniversiteler
                </Text>
                {!tempUniversity && <Text style={styles.checkMark}>✓</Text>}
              </TouchableOpacity>
              {filteredUniversities.map((uni) => {
                const isActive = tempUniversity?.id === uni.id;
                return (
                  <TouchableOpacity
                    key={uni.id}
                    style={[
                      styles.modalItem,
                      isActive && styles.modalItemActive,
                    ]}
                    onPress={() => handleSelectUniversity(uni)}
                  >
                    <View style={styles.uniItemContainer}>
                      <Text style={[styles.modalItemText, isActive && styles.modalItemTextActive]}>
                        {uni.name}
                      </Text>
                      <Text style={styles.uniItemSubText}>
                        {uni.city} • {uni.type}
                      </Text>
                    </View>
                    {isActive && <Text style={styles.checkMark}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Birincil Seçim Modalları */}
      {renderSimpleSelectModal(showScoreTypeModal, setShowScoreTypeModal, 'Puan Türü Seçin', scoreTypes, selectedScoreType, setSelectedScoreType)}

      {/* Gelişmiş Filtreleme Modalı (Slide-up Panel) */}
      <Modal
        visible={showAdvancedModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          Keyboard.dismiss();
          setShowAdvancedModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.advancedModalContent}
          >
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Gelişmiş Filtreler</Text>
                <Text style={styles.modalSubtitle}>Kriterlerinizi detaylandırarak arayın</Text>
              </View>
              <TouchableOpacity onPress={() => {
                Keyboard.dismiss();
                setShowAdvancedModal(false);
              }}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.modalFormScroll}
              contentContainerStyle={styles.modalFormContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              automaticallyAdjustKeyboardInsets
            >
              {/* Üniversite Seçimi */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Üniversite</Text>
                {renderDropdown(tempUniversity, 'Üniversite Seçin', () => {
                  Keyboard.dismiss();
                  setShowAdvancedModal(false);
                  setShowUniversityModal(true);
                })}
              </View>

              {/* Derece Türü */}
              {renderInlineSelector('Derece Türü (Ön Lisans / Lisans)', ['Lisans', 'Ön Lisans'], tempDegreeType, setTempDegreeType)}

              {/* Üniversite Türü */}
              {renderInlineSelector('Üniversite Türü', universityTypes, tempUniversityType, setTempUniversityType)}

              {/* Ücret / Burs */}
              {renderInlineSelector('Burs / Ücret Durumu', scholarshipTypes, tempScholarshipType, setTempScholarshipType)}

              {/* Öğretim Türü */}
              {renderInlineSelector('Öğretim Türü', educationTypes, tempEducationType, setTempEducationType)}

              {/* Program Kodu */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Program Kodu (ÖSYM Kodu)</Text>
                <TextInput
                  style={[styles.gridInput, tempProgramCode && styles.gridInputActive]}
                  placeholder="Örn: 104810123"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  value={tempProgramCode}
                  onChangeText={setTempProgramCode}
                  returnKeyType="done"
                />
              </View>

              {/* Başarı Sırası Aralığı */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Başarı Sırası Aralığı</Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.gridInput, tempMinRank && styles.gridInputActive]}
                      placeholder="En Az Sıralama"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                      value={tempMinRank}
                      onChangeText={setTempMinRank}
                      returnKeyType="done"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextInput
                      style={[styles.gridInput, tempMaxRank && styles.gridInputActive]}
                      placeholder="En Çok Sıralama"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                      value={tempMaxRank}
                      onChangeText={setTempMaxRank}
                      returnKeyType="done"
                    />
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalClearButton}
                onPress={clearAdvancedFilters}
                activeOpacity={0.7}
              >
                <Text style={styles.modalClearButtonText}>Temizle</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalApplyButton}
                onPress={applyAdvancedFilters}
                activeOpacity={0.7}
              >
                <Text style={styles.modalApplyButtonText}>Filtreleri Uygula</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Sıralama Modal */}
      <Modal
        visible={showSortModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSortModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sıralama</Text>
              <TouchableOpacity onPress={() => setShowSortModal(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalList}>
              {SORT_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  style={[
                    styles.modalItem,
                    sortBy === option.key && styles.modalItemActive,
                  ]}
                  onPress={() => {
                    setSortBy(option.key);
                    setShowSortModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalItemText,
                      sortBy === option.key && styles.modalItemTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {sortBy === option.key && (
                    <Text style={styles.checkMark}>✓</Text>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fa',
  },
  mainFilterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    rowGap: 10,
    justifyContent: 'space-between',
  },
  gridItemPrimary: {
    width: '48.5%',
  },
  advancedFilterButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    height: 46,
  },
  advancedFilterButtonActive: {
    backgroundColor: '#e0e7ff',
    borderColor: '#6366f1',
  },
  advancedFilterButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  advancedFilterButtonTextActive: {
    color: '#4f46e5',
  },
  clearAllLinkText: {
    color: '#ef4444',
    fontSize: 13,
    fontWeight: '600',
    marginRight: 8,
  },
  gridContainerDesktop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    rowGap: 12,
    justifyContent: 'space-between',
  },
  gridContainerMobile: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  gridItemDesktop: {
    width: '24%',
  },
  gridItemMobile: {
    width: '48.5%',
  },
  gridDropdown: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    height: 46,
  },
  gridDropdownActive: {
    borderColor: '#6366f1',
    backgroundColor: '#f8fafc',
  },
  gridDropdownText: {
    fontSize: 13,
    color: '#64748b',
    flex: 1,
    marginRight: 4,
  },
  gridDropdownTextFilled: {
    color: '#4f46e5',
    fontWeight: '600',
  },
  gridDropdownArrow: {
    fontSize: 10,
    color: '#94a3b8',
  },
  gridDropdownArrowActive: {
    color: '#6366f1',
  },
  gridInput: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#334155',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    height: 46,
  },
  gridInputActive: {
    borderColor: '#6366f1',
    color: '#4f46e5',
    fontWeight: '600',
  },
  clearAllTextButton: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: 46,
  },
  clearAllText: {
    color: '#ef4444',
    fontWeight: '600',
    fontSize: 13,
  },
  // Arama
  searchSection: {
    backgroundColor: '#ffffff',
    paddingTop: 8,
    paddingBottom: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    gap: 8,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f7fa',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1a1a2e',
    paddingVertical: 0,
  },
  clearButton: {
    fontSize: 16,
    color: '#adb5bd',
    padding: 4,
  },
  filterIconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f5f7fa',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e9ecef',
    position: 'relative',
  },
  filterIconButtonActive: {
    backgroundColor: '#e8f0fe',
    borderColor: '#1a73e8',
  },
  filterIconText: {
    fontSize: 20,
  },
  filterBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#F44336',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  filterBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  // Filtre Chips
  filterChipsContainer: {
    marginTop: 8,
  },
  filterChipsContent: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
    flexDirection: 'row',
  },
  filterChip: {
    backgroundColor: '#f0f2f5',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: '#1a73e8',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#495057',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  sortChip: {
    backgroundColor: '#e8f0fe',
  },
  rankChip: {
    backgroundColor: '#e8f0fe',
  },
  advancedChip: {
    backgroundColor: '#f0e6ff',
  },
  // Sonuç Sayısı
  resultCountBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  resultCountText: {
    fontSize: 13,
    color: '#6c757d',
    fontWeight: '500',
  },
  rankIndicator: {
    fontSize: 12,
    color: '#1a73e8',
    fontWeight: '600',
    backgroundColor: '#e8f0fe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  // Program Kartları
  listContainer: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  programCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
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
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  riskLabelText: {
    fontSize: 13,
    fontWeight: '700',
    marginRight: 8,
  },
  riskLabelContainer: {
    flexDirection: 'column',
    marginRight: 8,
  },
  miniProgressBarContainer: {
    height: 4,
    backgroundColor: '#e9ecef',
    borderRadius: 2,
    overflow: 'hidden',
    width: 60,
    marginTop: 3,
  },
  miniProgressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  universityName: {
    fontSize: 13,
    color: '#6c757d',
    fontWeight: '500',
    flex: 1,
  },
  scoreTypeBadge: {
    backgroundColor: '#e8f0fe',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  scoreTypeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1a73e8',
  },
  programName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
    lineHeight: 22,
  },
  cardDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  detailItem: {
    alignItems: 'center',
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    color: '#adb5bd',
    marginBottom: 3,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a2e',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    paddingTop: 10,
  },
  scholarshipBadge: {
    backgroundColor: '#d4edda',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  scholarshipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#155724',
  },
  quotaText: {
    fontSize: 12,
    color: '#6c757d',
  },
  // Boş Durum
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#6c757d',
    textAlign: 'center',
    lineHeight: 20,
  },
  // Yükleniyor
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: '#6c757d',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  advancedModalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#6c757d',
    marginTop: 4,
  },
  modalCloseButton: {
    fontSize: 20,
    color: '#6c757d',
    padding: 4,
  },
  modalSearchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  modalSearchInput: {
    backgroundColor: '#f5f7fa',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#1a1a2e',
  },
  modalList: {
    paddingHorizontal: 8,
    paddingBottom: 32,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginVertical: 2,
  },
  modalItemActive: {
    backgroundColor: '#e8f0fe',
  },
  modalItemText: {
    fontSize: 15,
    color: '#1a1a2e',
  },
  modalItemTextActive: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  checkMark: {
    fontSize: 18,
    color: '#1a73e8',
    fontWeight: '700',
  },
  uniItemContainer: {
    flex: 1,
  },
  uniItemSubText: {
    fontSize: 11,
    color: '#adb5bd',
    marginTop: 2,
  },
  // Gelişmiş Filtre Form Elemanları
  modalFormScroll: {
    flex: 1,
  },
  modalFormContent: {
    padding: 20,
    paddingBottom: 40,
  },
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#495057',
    marginBottom: 8,
  },
  formRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formSelectButton: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e9ecef',
  },
  formSelectButtonActive: {
    backgroundColor: '#e8f0fe',
    borderColor: '#1a73e8',
  },
  formSelectText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#495057',
  },
  formSelectTextActive: {
    color: '#1a73e8',
    fontWeight: '700',
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: '#e9ecef',
  },
  dropdownTriggerText: {
    fontSize: 14,
    color: '#adb5bd',
  },
  dropdownTriggerTextFilled: {
    color: '#1a1a2e',
    fontWeight: '600',
  },
  dropdownIcon: {
    fontSize: 11,
    color: '#6c757d',
  },
  formTextInput: {
    backgroundColor: '#f8f9fa',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#1a1a2e',
    borderWidth: 1.5,
    borderColor: '#e9ecef',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
    gap: 12,
    backgroundColor: '#ffffff',
  },
  modalClearButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#F44336',
    alignItems: 'center',
  },
  modalClearButtonText: {
    color: '#F44336',
    fontWeight: '700',
    fontSize: 15,
  },
  modalApplyButton: {
    flex: 2,
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalApplyButtonText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  inlineSelectorContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  inlineSelectorChip: {
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineSelectorChipActive: {
    backgroundColor: '#e0e7ff',
    borderColor: '#6366f1',
  },
  inlineSelectorChipText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
  },
  inlineSelectorChipTextActive: {
    color: '#4f46e5',
    fontWeight: '700',
  },
});
