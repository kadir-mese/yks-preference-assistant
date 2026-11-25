/**
 * Risk Servisi
 * Program bazlı yerleşme riski hesaplama
 */

import { hesaplaRisk, formatOran, getRiskEmoji } from '../utils/riskCalculator';
import { getProgramById } from './programService';

/**
 * Tek bir program için yerleşme riskini hesaplar
 * @param {number} programId - Program ID
 * @param {number} kullaniciSiralamasi - Kullanıcının YKS başarı sırası
 * @returns {Promise<object>} Risk sonucu ve program bilgisi
 */
export async function calculateProgramRisk(programId, kullaniciSiralamasi) {
  try {
    const program = await getProgramById(programId);

    if (!program) {
      return {
        program: null,
        risk: {
          oran: null,
          sonuc: 'Hesaplanamadı',
          renk: '#999999',
          aciklama: 'Program bulunamadı.',
        },
        formattedOran: '-',
        emoji: '❓',
      };
    }

    const risk = hesaplaRisk(kullaniciSiralamasi, program.success_rank);

    return {
      program: {
        id: program.id,
        programName: program.program_name,
        universityName: program.university_name,
        city: program.city,
        scoreType: program.score_type,
        baseScore: program.base_score,
        successRank: program.success_rank,
        scholarshipType: program.scholarship_type,
      },
      risk,
      formattedOran: formatOran(risk.oran),
      emoji: getRiskEmoji(risk.sonuc),
    };
  } catch (error) {
    console.error('Risk hesaplama hatası:', error);
    return {
      program: null,
      risk: {
        oran: null,
        sonuc: 'Hata',
        renk: '#999999',
        aciklama: 'Risk hesaplanırken bir hata oluştu.',
      },
      formattedOran: '-',
      emoji: '❓',
    };
  }
}

/**
 * Birden fazla program için toplu risk hesaplama
 * @param {Array<number>} programIds - Program ID dizisi
 * @param {number} kullaniciSiralamasi - Kullanıcının YKS başarı sırası
 * @returns {Promise<Array>} Risk sonuçları dizisi
 */
export async function calculateBulkRisk(programIds, kullaniciSiralamasi) {
  if (!programIds || programIds.length === 0) {
    return [];
  }

  const results = await Promise.all(
    programIds.map((id) => calculateProgramRisk(id, kullaniciSiralamasi))
  );

  return results;
}

/**
 * Risk sonuçlarını sıralar (güvenli → çok riskli)
 * @param {Array} riskResults - Risk sonuçları dizisi
 * @returns {Array} Sıralanmış sonuçlar
 */
export function sortByRisk(riskResults) {
  const riskOrder = {
    'Güvenli': 1,
    'Olası': 2,
    'Riskli': 3,
    'Çok Riskli': 4,
    'Hesaplanamadı': 5,
    'Hata': 6,
  };

  return [...riskResults].sort((a, b) => {
    const orderA = riskOrder[a.risk.sonuc] || 99;
    const orderB = riskOrder[b.risk.sonuc] || 99;
    return orderA - orderB;
  });
}
