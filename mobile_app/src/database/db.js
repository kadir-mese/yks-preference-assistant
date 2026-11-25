/**
 * Veritabanı Yönetim Modülü
 * expo-sqlite kullanarak SQLite veritabanı işlemleri
 */

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';

let db = null;

/**
 * Veritabanını başlatır ve açar.
 * Asset olarak paketlenmiş DB dosyasını belge dizinine kopyalar.
 */
export async function initDatabase() {
  try {
    // Use a separate filename and never replace an existing demo database.
    const dbName = 'yks_synthetic_demo_v1.db';
    const directory = `${FileSystem.documentDirectory}SQLite`;
    const dbPath = `${directory}/${dbName}`;
    const dirInfo = await FileSystem.getInfoAsync(directory);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    }
    if (!(await FileSystem.getInfoAsync(dbPath)).exists) {
      const asset = Asset.fromModule(require('../../assets/database/app_database_v3.sqlite'));
      await asset.downloadAsync();
      if (!asset.localUri) throw new Error('Demo database asset is unavailable');
      await FileSystem.copyAsync({ from: asset.localUri, to: dbPath });
    }
    // Veritabanını aç
    db = await SQLite.openDatabaseAsync(dbName);
    console.log('Veritabanı başarıyla açıldı');

    // Favoriler tablosunu oluştur (yoksa)
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS favorites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        program_id INTEGER NOT NULL UNIQUE,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Tercih listesi tablosunu oluştur (yoksa)
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS preference_list (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        program_id INTEGER NOT NULL UNIQUE,
        rank_order INTEGER NOT NULL,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Kullanıcı tabloları hazır');
    return db;
  } catch (error) {
    console.error('Veritabanı başlatma hatası:', error);
    throw error;
  }
}

/**
 * Veritabanı bağlantısını döndürür
 */
export function getDatabase() {
  if (!db) {
    throw new Error('Veritabanı henüz başlatılmadı. Önce initDatabase() çağırın.');
  }
  return db;
}

/**
 * SQL sorgusu çalıştırır (INSERT, UPDATE, DELETE)
 * @param {string} query - SQL sorgusu
 * @param {Array} params - Sorgu parametreleri
 * @returns {Promise<object>} Çalıştırma sonucu
 */
export async function executeSql(query, params = []) {
  try {
    const database = getDatabase();
    const result = await database.runAsync(query, params);
    return result;
  } catch (error) {
    console.error('SQL çalıştırma hatası:', error, '\nSorgu:', query);
    throw error;
  }
}

/**
 * SELECT sorgusu çalıştırır ve tüm sonuçları döndürür
 * @param {string} query - SQL sorgusu
 * @param {Array} params - Sorgu parametreleri
 * @returns {Promise<Array>} Sonuç dizisi
 */
export async function getAll(query, params = []) {
  try {
    const database = getDatabase();
    const results = await database.getAllAsync(query, params);
    return results || [];
  } catch (error) {
    console.error('Veri çekme hatası:', error, '\nSorgu:', query);
    throw error;
  }
}

/**
 * SELECT sorgusu çalıştırır ve ilk sonucu döndürür
 * @param {string} query - SQL sorgusu
 * @param {Array} params - Sorgu parametreleri
 * @returns {Promise<object|null>} İlk sonuç veya null
 */
export async function getFirst(query, params = []) {
  try {
    const database = getDatabase();
    const result = await database.getFirstAsync(query, params);
    return result || null;
  } catch (error) {
    console.error('Veri çekme hatası:', error, '\nSorgu:', query);
    throw error;
  }
}

/**
 * Veritabanı bağlantısını kapatır
 */
export async function closeDatabase() {
  if (db) {
    await db.closeAsync();
    db = null;
    console.log('Veritabanı bağlantısı kapatıldı');
  }
}
