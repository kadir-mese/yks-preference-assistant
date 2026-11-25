/**
 * Yerleşme İhtimali Hesaplama Modülü
 * Kullanıcının YKS başarı sırasına göre programa yerleşme ihtimalini hesaplar
 */

/**
 * Yerleşme ihtimali yüzdesi hesaplar
 * @param {number} userRank - Kullanıcının YKS başarı sırası
 * @param {number} programRank - Programın taban başarı sırası
 * @returns {string} Yüzdelik ihtimal değeri (ör: "85.50")
 */
export function calculatePlacementChance(userRank, programRank) {
  if (!Number.isFinite(userRank) || !Number.isFinite(programRank) || userRank <= 0 || programRank <= 0) return "0.00";

  const ratio = userRank / programRank;
  let chance = 0;

  if (ratio <= 0.80) {
    chance = 96 + (0.80 - ratio) / 0.80 * 3;
  } else if (ratio <= 1.0) {
    chance = 88 + ((1.0 - ratio) / 0.20) * 8;
  } else if (ratio <= 1.10) {
    chance = 74 + ((1.10 - ratio) / 0.10) * 14;
  } else if (ratio <= 1.20) {
    chance = 52 + ((1.20 - ratio) / 0.10) * 22;
  } else if (ratio <= 1.30) {
    chance = 31 + ((1.30 - ratio) / 0.10) * 21;
  } else if (ratio <= 1.50) {
    chance = 5 + ((1.50 - ratio) / 0.20) * 26;
  } else {
    chance = 1;
  }

  return Math.max(1, Math.min(99, chance)).toFixed(2);
}

/**
 * İhtimal yüzdesine göre dinamik renk döndürür
 * @param {number} chance - Yüzdelik ihtimal değeri
 * @returns {string} Hex renk kodu
 */
export function getPlacementColor(chance) {
  if (chance >= 80) return '#10b981';   // Yeşil — Güvenli Tercih
  if (chance >= 40) return '#f59e0b';   // Turuncu — Ortalama İhtimal
  return '#ef4444';                      // Kırmızı — Düşük İhtimal
}

/**
 * İhtimal yüzdesine göre açıklama metni döndürür
 * @param {number} chance - Yüzdelik ihtimal değeri
 * @returns {string} Açıklama metni
 */
export function getPlacementLabel(chance) {
  if (chance >= 80) return 'Güvenli Tercih';
  if (chance >= 40) return 'Ortalama İhtimal';
  return 'Düşük İhtimal / Sürpriz';
}

/**
 * İhtimal yüzdesine göre emoji döndürür
 * @param {number} chance - Yüzdelik ihtimal değeri
 * @returns {string} Emoji
 */
export function getPlacementEmoji(chance) {
  if (chance >= 80) return '🟢';
  if (chance >= 40) return '🟡';
  return '🔴';
}

export function getPlacementCategory(chance) {
  if (chance >= 88) return 'Güvenli';
  if (chance >= 70) return 'Olası';
  if (chance >= 40) return 'Riskli';
  return 'Çok Riskli';
}

// --- Geriye dönük uyumluluk için eski fonksiyonlar (kaldırılabilir) ---

/**
 * @deprecated calculatePlacementChance kullanın
 */
export function hesaplaRisk(kullaniciSiralamasi, bolumSiralamasi) {
  const chanceStr = calculatePlacementChance(kullaniciSiralamasi, bolumSiralamasi);
  const chance = parseFloat(chanceStr);
  const color = getPlacementColor(chance);
  const label = getPlacementLabel(chance);

  return {
    oran: kullaniciSiralamasi && bolumSiralamasi ? kullaniciSiralamasi / bolumSiralamasi : null,
    chance,
    sonuc: label,
    renk: color,
    aciklama: `Yerleşme ihtimaliniz %${chanceStr} olarak hesaplandı.`,
  };
}

/**
 * @deprecated Artık kullanılmıyor
 */
export function formatOran(oran) {
  if (oran === null || oran === undefined) return '-';
  return `%${(oran * 100).toFixed(1)}`;
}

/**
 * @deprecated getPlacementEmoji kullanın
 */
export function getRiskEmoji(sonuc) {
  switch (sonuc) {
    case 'Güvenli Tercih':
      return '🟢';
    case 'Ortalama İhtimal':
      return '🟡';
    case 'Düşük İhtimal / Sürpriz':
      return '🔴';
    default:
      return '❓';
  }
}
