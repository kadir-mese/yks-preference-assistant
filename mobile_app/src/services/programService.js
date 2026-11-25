/**
 * Program Servisi
 * Üniversite programları ile ilgili veritabanı işlemleri
 */

import { getAll, getFirst, executeSql } from '../database/db';

/**
 * Tüm programları üniversite ve puan bilgileriyle birlikte getirir
 * @returns {Promise<Array>} Program listesi
 */
export async function getAllPrograms() {
  const query = `
    SELECT
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status
    FROM programs p
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    ORDER BY ps.success_rank ASC NULLS LAST
  `;
  return await getAll(query);
}

/**
 * ID'ye göre tek bir programı tüm detaylarıyla getirir
 * @param {number} id - Program ID
 * @returns {Promise<object|null>} Program detayları
 */
export async function getProgramById(id) {
  const query = `
    SELECT
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      p.university_id,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status
    FROM programs p
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    WHERE p.id = ?
  `;
  return await getFirst(query, [id]);
}

/**
 * Program adı, bölüm adı, üniversite adı veya şehre göre akıllı arama yapar
 * SQLite'ın Türkçe büyük/küçük harf sorununu aşmak için çoklu parametre kullanır
 * @param {string} searchQuery - Arama metni
 * @returns {Promise<Array>} Eşleşen programlar
 */
export async function searchPrograms(searchQuery) {
  if (!searchQuery || searchQuery.trim().length === 0) {
    return await getAllPrograms();
  }

  const term = searchQuery.trim().toLocaleLowerCase('tr-TR').replace(/[!%_]/g, '!$&');
  const pattern = `%${term}%`;

  const query = `
    SELECT
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status
    FROM programs p
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    WHERE
      ${turkishLowerSql('p.program_name_raw')} LIKE ? ESCAPE '!'
      OR ${turkishLowerSql('p.department_base_name')} LIKE ? ESCAPE '!'
      OR ${turkishLowerSql('u.name')} LIKE ? ESCAPE '!'
      OR ${turkishLowerSql('COALESCE(p.city, u.city)')} LIKE ? ESCAPE '!'
    ORDER BY ps.success_rank ASC NULLS LAST
  `;

  return await getAll(query, [pattern, pattern, pattern, pattern]);
}

// SQLite LOWER() folds ASCII only. Call this with static SQL column expressions.
function turkishLowerSql(expression) {
  const substitutions = [['I', 'ı'], ['İ', 'i'], ['Ç', 'ç'], ['Ğ', 'ğ'], ['Ö', 'ö'], ['Ş', 'ş'], ['Ü', 'ü']];
  const folded = substitutions.reduce(
    (sql, [capital, lowercase]) => `REPLACE(${sql}, '${capital}', '${lowercase}')`,
    expression
  );
  return `LOWER(${folded})`;
}
/**
 * Filtrelere göre program listesi getirir
 * @param {object} filters - Filtre parametreleri
 * @param {string} [filters.city] - Şehir filtresi
 * @param {string} [filters.scoreType] - Puan türü filtresi
 * @param {string} [filters.scholarshipType] - Burs türü filtresi
 * @param {string} [filters.department] - Bölüm adı filtresi
 * @param {number} [filters.universityId] - Üniversite ID filtresi
 * @param {string} [filters.degreeType] - Derece filtresi ('Lisans' veya 'Ön Lisans')
 * @param {string} [filters.universityType] - Üniversite türü filtresi ('Devlet', 'Vakıf' vb.)
 * @param {string} [filters.educationType] - Öğretim türü filtresi ('Normal Öğretim' vb.)
 * @param {string} [filters.programCode] - Program kodu filtresi (p.id)
 * @param {number} [filters.minRank] - En az başarı sırası
 * @param {number} [filters.maxRank] - En çok başarı sırası
 * @returns {Promise<Array>} Filtrelenmiş programlar
 */
export async function filterPrograms({
  city,
  scoreType,
  scholarshipType,
  department,
  universityId,
  degreeType,
  universityType,
  educationType,
  programCode,
  minRank,
  maxRank,
} = {}) {
  let query = `
    SELECT
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status
    FROM programs p
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    WHERE 1=1
  `;
  const params = [];

  if (city) {
    query += ' AND COALESCE(p.city, u.city) = ?';
    params.push(city);
  }

  if (scoreType) {
    query += ' AND p.score_type = ?';
    params.push(scoreType);
  }

  if (scholarshipType) {
    query += ' AND p.scholarship_type = ?';
    params.push(scholarshipType);
  }

  if (department) {
    query += ' AND p.department_base_name = ?';
    params.push(department);
  }

  if (universityId) {
    query += ' AND p.university_id = ?';
    params.push(universityId);
  }

  if (degreeType) {
    if (degreeType === 'Ön Lisans') {
      query += " AND p.score_type = 'TYT'";
    } else if (degreeType === 'Lisans') {
      query += " AND p.score_type != 'TYT'";
    }
  }

  if (universityType) {
    query += ' AND u.type = ?';
    params.push(universityType);
  }

  if (educationType) {
    query += ' AND p.education_type = ?';
    params.push(educationType);
  }

  if (programCode) {
    query += ' AND p.id = ?';
    params.push(parseInt(programCode, 10));
  }

  if (minRank) {
    query += ' AND ps.success_rank >= ?';
    params.push(parseInt(minRank, 10));
  }

  if (maxRank) {
    query += ' AND ps.success_rank <= ?';
    params.push(parseInt(maxRank, 10));
  }

  query += ' ORDER BY ps.success_rank ASC NULLS LAST';

  return await getAll(query, params);
}

/**
 * Belirli bir şehirdeki programları getirir
 * @param {string} city - Şehir adı
 * @returns {Promise<Array>} Program listesi
 */
export async function getProgramsByCity(city) {
  return await filterPrograms({ city });
}

/**
 * Tüm benzersiz şehirleri getirir
 * @returns {Promise<Array>} Şehir listesi
 */
export async function getAllCities() {
  const query = `
    SELECT DISTINCT city
    FROM universities
    WHERE city IS NOT NULL AND city != ''
    ORDER BY city ASC
  `;
  const results = await getAll(query);
  return results.map((r) => r.city);
}

/**
 * Tüm benzersiz puan türlerini getirir
 * @returns {Promise<Array>} Puan türü listesi
 */
export async function getAllScoreTypes() {
  const query = `
    SELECT DISTINCT score_type
    FROM programs
    WHERE score_type IS NOT NULL AND score_type != ''
    ORDER BY score_type ASC
  `;
  const results = await getAll(query);
  return results.map((r) => r.score_type);
}

/**
 * Favorilere program ekler
 * @param {number} programId - Program ID
 */
export async function addToFavorites(programId) {
  const query = `
    INSERT INTO favorites (program_id)
    SELECT ? WHERE NOT EXISTS (SELECT 1 FROM favorites WHERE program_id = ?)
  `;
  return await executeSql(query, [programId, programId]);
}

/**
 * Favorilerden program çıkarır
 * @param {number} programId - Program ID
 */
export async function removeFromFavorites(programId) {
  const query = `DELETE FROM favorites WHERE program_id = ?`;
  return await executeSql(query, [programId]);
}

/**
 * Programın favorilerde olup olmadığını kontrol eder
 * @param {number} programId - Program ID
 * @returns {Promise<boolean>}
 */
export async function isFavorite(programId) {
  const result = await getFirst(
    'SELECT id FROM favorites WHERE program_id = ?',
    [programId]
  );
  return !!result;
}

/**
 * Tüm favori programları getirir
 * @returns {Promise<Array>}
 */
export async function getFavoritePrograms() {
  const query = `
    SELECT
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status,
      f.added_at as favorite_added_at
    FROM favorites f
    INNER JOIN programs p ON f.program_id = p.id
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    ORDER BY f.added_at DESC
  `;
  return await getAll(query);
}

/**
 * Tercih listesine program ekler
 * @param {number} programId - Program ID
 */
export async function addToPreferenceList(programId) {
  const query = `
    INSERT INTO preference_list (program_id, rank_order)
    SELECT ?, (SELECT COALESCE(MAX(rank_order), 0) + 1 FROM preference_list)
    WHERE NOT EXISTS (SELECT 1 FROM preference_list WHERE program_id = ?)
  `;
  return await executeSql(query, [programId, programId]);
}

/**
 * Tercih listesinden program çıkarır
 * @param {number} programId - Program ID
 */
export async function removeFromPreferenceList(programId) {
  const query = `DELETE FROM preference_list WHERE program_id = ?`;
  return await executeSql(query, [programId]);
}

/**
 * Programın tercih listesinde olup olmadığını kontrol eder
 * @param {number} programId - Program ID
 * @returns {Promise<boolean>}
 */
export async function isInPreferenceList(programId) {
  const result = await getFirst(
    'SELECT id FROM preference_list WHERE program_id = ?',
    [programId]
  );
  return !!result;
}

/**
 * Tercih listesini sıralı olarak getirir
 * @returns {Promise<Array>}
 */
export async function getPreferenceList() {
  const query = `
    SELECT
      pl.id as preference_id,
      pl.rank_order,
      pl.added_at as preference_added_at,
      p.id,
      p.program_name_raw AS program_name,
      p.education_type,
      p.language,
      p.scholarship_type,
      p.score_type,
      ps.quota,
      p.department_base_name AS base_name,
      u.name AS university_name,
      COALESCE(p.city, u.city, '-') AS city,
      u.type AS university_type,
      ps.base_score,
      ps.success_rank,
      NULL AS max_score,
      NULL AS max_rank,
      ps.year,
      ps.data_status
    FROM preference_list pl
    INNER JOIN programs p ON pl.program_id = p.id
    LEFT JOIN universities u ON p.university_id = u.id
    LEFT JOIN program_scores ps ON p.id = ps.program_id
    ORDER BY pl.rank_order ASC
  `;
  return await getAll(query);
}

/**
 * Tercih sıralamasını günceller
 * @param {number} programId - Program ID
 * @param {number} newRank - Yeni sıra
 */
export async function updatePreferenceRank(programId, newRank) {
  const query = `
    UPDATE preference_list SET rank_order = ? WHERE program_id = ?
  `;
  return await executeSql(query, [newRank, programId]);
}

/**
 * İki tercihin sıralamasını değiştirir
 * @param {number} programId1 - İlk program ID
 * @param {number} rank1 - İlk programın mevcut sırası
 * @param {number} programId2 - İkinci program ID
 * @param {number} rank2 - İkinci programın mevcut sırası
 */
export async function swapPreferenceRanks(programId1, rank1, programId2, rank2) {
  return await executeSql(
    'UPDATE preference_list SET rank_order = CASE program_id WHEN ? THEN ? WHEN ? THEN ? END WHERE program_id IN (?, ?)',
    [programId1, rank2, programId2, rank1, programId1, programId2]
  );
}

/**
 * Tüm benzersiz bölüm (base_name) isimlerini getirir
 * @returns {Promise<Array>} Bölüm listesi
 */
export async function getAllDepartments(filters = {}) {
  const { city, scoreType } = filters;
  let query = `
    SELECT DISTINCT p.department_base_name
    FROM programs p
    LEFT JOIN universities u ON p.university_id = u.id
    WHERE p.department_base_name IS NOT NULL AND p.department_base_name != ''
  `;
  const params = [];
  if (city) {
    query += ` AND COALESCE(p.city, u.city, '-') = ?`;
    params.push(city);
  }
  if (scoreType) {
    query += ` AND p.score_type = ?`;
    params.push(scoreType);
  }
  query += ` ORDER BY p.department_base_name ASC`;

  const results = await getAll(query, params);
  return results.map((r) => r.department_base_name);
}

/**
 * Tüm benzersiz üniversiteleri getirir
 * @returns {Promise<Array>} Üniversite listesi
 */
export async function getAllUniversities() {
  const query = `
    SELECT id, name, city, type
    FROM universities
    ORDER BY name ASC
  `;
  return await getAll(query);
}

/**
 * Tüm benzersiz öğretim türlerini getirir
 * @returns {Promise<Array>} Öğretim türü listesi
 */
export async function getAllEducationTypes() {
  const query = `
    SELECT DISTINCT education_type
    FROM programs
    WHERE education_type IS NOT NULL AND education_type != ''
    ORDER BY education_type ASC
  `;
  const results = await getAll(query);
  return results.map((r) => r.education_type);
}

/**
 * Tüm benzersiz burs türlerini getirir
 * @returns {Promise<Array>} Burs türü listesi
 */
export async function getAllScholarshipTypes() {
  const query = `
    SELECT DISTINCT scholarship_type
    FROM programs
    WHERE scholarship_type IS NOT NULL AND scholarship_type != ''
    ORDER BY scholarship_type ASC
  `;
  const results = await getAll(query);
  return results.map((r) => r.scholarship_type);
}

/**
 * Tüm benzersiz üniversite türlerini getirir
 * @returns {Promise<Array>} Üniversite türü listesi
 */
export async function getAllUniversityTypes() {
  const query = `
    SELECT DISTINCT type
    FROM universities
    WHERE type IS NOT NULL AND type != ''
    ORDER BY type ASC
  `;
  const results = await getAll(query);
  return results.map((r) => r.type);
}

/**
 * Programın yıllara göre puan/sıralama geçmişini getirir
 * @param {number} programId - Program ID
 * @returns {Promise<Array>} Yıllık puan geçmişi listesi
 */
export async function getProgramScoreHistory(programId) {
  const query = `
    SELECT
      year,
      quota,
      base_score,
      success_rank
    FROM program_score_history
    WHERE program_id = ?
    ORDER BY year DESC
  `;
  return await getAll(query, [programId]);
}

export async function getCityProfile(cityName) {
  if (!cityName || cityName.trim() === '' || cityName.trim() === '-') return null;
  const trimmed = cityName.trim().toLocaleLowerCase('tr-TR');
  const query = `
    SELECT *
    FROM city_profiles
    WHERE ${turkishLowerSql('TRIM(city_name)')} = ?
    LIMIT 1
  `;
  return await getFirst(query, [trimmed]);
}
