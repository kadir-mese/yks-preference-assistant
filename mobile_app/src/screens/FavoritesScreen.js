/**
 * Favoriler Ekranı
 * Kullanıcının beğendiği programları listeler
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
import { getFavoritePrograms, removeFromFavorites } from '../services/programService';
import { calculatePlacementChance, getPlacementColor } from '../utils/riskCalculator';

export default function FavoritesScreen({ navigation, route }) {
  const userRank = route.params?.userRank || null;
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  // Ekran her odaklandığında yeniden yükle
  useFocusEffect(
    useCallback(() => {
      loadFavorites();
    }, [])
  );

  const loadFavorites = async () => {
    try {
      setLoading(true);
      const data = await getFavoritePrograms();
      setFavorites(data);
    } catch (error) {
      console.error('Favoriler yüklenemedi:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveFavorite = useCallback(
    (programId, programName) => {
      Alert.alert(
        'Favoriyi Kaldır',
        `"${programName}" programını favorilerden çıkarmak istediğinize emin misiniz?`,
        [
          { text: 'İptal', style: 'cancel' },
          {
            text: 'Kaldır',
            style: 'destructive',
            onPress: async () => {
              try {
                await removeFromFavorites(programId);
                setFavorites((prev) =>
                  prev.filter((item) => item.id !== programId)
                );
              } catch (error) {
                console.error('Favori kaldırma hatası:', error);
              }
            },
          },
        ]
      );
    },
    []
  );

  const getRiskColor = useCallback(
    (successRank) => {
      if (!userRank || !successRank) return null;
      const chance = parseFloat(calculatePlacementChance(userRank, successRank));
      return getPlacementColor(chance);
    },
    [userRank]
  );

  const formatNumber = (num) => {
    if (!num) return '-';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const renderFavoriteItem = useCallback(
    ({ item }) => {
      const riskColor = getRiskColor(item.success_rank);

      return (
        <TouchableOpacity
          style={styles.favoriteCard}
          onPress={() =>
            navigation.navigate('ProgramDetail', {
              programId: item.id,
              userRank: userRank,
            })
          }
          activeOpacity={0.7}
        >
          <View style={styles.cardContent}>
            <View style={styles.cardLeft}>
              {riskColor && (
                <View
                  style={[styles.riskStripe, { backgroundColor: riskColor }]}
                />
              )}
              <View style={styles.cardInfo}>
                <Text style={styles.universityName} numberOfLines={1}>
                  {item.university_name || 'Bilinmiyor'}
                </Text>
                <Text style={styles.programName} numberOfLines={2}>
                  {item.program_name || 'Bilinmiyor'}
                </Text>

                <View style={styles.cardDetails}>
                  <Text style={styles.detailText}>
                    📍 {item.city || '-'}
                  </Text>
                  <Text style={styles.detailText}>
                    📊 {item.base_score ? item.base_score.toFixed(2) : '-'}
                  </Text>
                  <Text style={styles.detailText}>
                    🏆 {formatNumber(item.success_rank)}
                  </Text>
                </View>

                <View style={styles.badgeRow}>
                  <View style={styles.scoreTypeBadge}>
                    <Text style={styles.scoreTypeBadgeText}>
                      {item.score_type || '-'}
                    </Text>
                  </View>
                  {item.scholarship_type &&
                    item.scholarship_type !== 'Ücretli' && (
                      <View style={styles.scholarshipBadge}>
                        <Text style={styles.scholarshipBadgeText}>
                          {item.scholarship_type}
                        </Text>
                      </View>
                    )}
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() =>
                handleRemoveFavorite(item.id, item.program_name)
              }
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.deleteButtonIcon}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      );
    },
    [getRiskColor, navigation, userRank, handleRemoveFavorite]
  );

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>⭐</Text>
      <Text style={styles.emptyTitle}>Henüz favori eklemediniz</Text>
      <Text style={styles.emptySubtitle}>
        Beğendiğiniz programları favorilere ekleyerek burada
        görüntüleyebilirsiniz.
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

  const keyExtractor = useCallback((item, index) => item?.id?.toString() || index.toString(), []);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1a73e8" />
        <Text style={styles.loadingText}>Favoriler yükleniyor...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {favorites.length > 0 && (
        <View style={styles.countBar}>
          <Text style={styles.countText}>
            ⭐ {favorites.length} favori program
          </Text>
        </View>
      )}

      <FlatList
        data={favorites}
        renderItem={renderFavoriteItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={renderEmptyState}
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
  // Sayaç
  countBar: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  countText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#495057',
  },
  // Liste
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexGrow: 1,
  },
  favoriteCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    marginBottom: 12,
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
  cardContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardLeft: {
    flex: 1,
    flexDirection: 'row',
  },
  riskStripe: {
    width: 4,
    alignSelf: 'stretch',
  },
  cardInfo: {
    flex: 1,
    padding: 16,
  },
  universityName: {
    fontSize: 12,
    color: '#6c757d',
    fontWeight: '500',
    marginBottom: 4,
  },
  programName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 10,
    lineHeight: 20,
  },
  cardDetails: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  detailText: {
    fontSize: 12,
    color: '#6c757d',
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreTypeBadge: {
    backgroundColor: '#e8f0fe',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  scoreTypeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1a73e8',
  },
  scholarshipBadge: {
    backgroundColor: '#d4edda',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  scholarshipBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#155724',
  },
  deleteButton: {
    padding: 16,
    justifyContent: 'center',
  },
  deleteButtonIcon: {
    fontSize: 20,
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
    backgroundColor: '#1a73e8',
    borderRadius: 12,
    paddingHorizontal: 28,
    paddingVertical: 13,
  },
  emptyActionText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
});
