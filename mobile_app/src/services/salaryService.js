/**
 * Maaş Servisi
 * Bölüm bazlı maaş bilgileri - department_salaries tablosundan
 */

import { getAll, getFirst } from '../database/db';

/**
 * Bölüm adına göre maaş bilgisi getirir (department_salaries tablosundan)
 * Önce tam eşleşme, sonra normalize edilmiş eşleşme dener.
 * @param {string} departmentBaseName - Bölümün temel adı (department_base_name)
 * @returns {Promise<object|null>} Maaş bilgileri
 */
export async function getSalaryByDepartment(departmentBaseName) {
  try {
    if (!departmentBaseName) return null;

    // 1. Tam eşleşme dene
    let salaryRow = await getFirst(
      `SELECT dept_name, dept_name_normalized, edu_level, sector, work_area,
              min_salary, avg_salary, max_salary, salary_range_raw
       FROM department_salaries
       WHERE dept_name = ?
       LIMIT 1`,
      [departmentBaseName]
    );

    // 2. Normalize edilmiş eşleşme dene (parantez içini kaldırarak)
    if (!salaryRow) {
      const normalized = normalizeDeptName(departmentBaseName);
      salaryRow = await getFirst(
        `SELECT dept_name, dept_name_normalized, edu_level, sector, work_area,
                min_salary, avg_salary, max_salary, salary_range_raw
         FROM department_salaries
         WHERE dept_name_normalized = ? OR dept_name = ?
         LIMIT 1`,
        [normalized, normalized]
      );
    }

    // 3. Kısmi eşleşme dene (LIKE ile)
    if (!salaryRow) {
      salaryRow = await getFirst(
        `SELECT dept_name, dept_name_normalized, edu_level, sector, work_area,
                min_salary, avg_salary, max_salary, salary_range_raw
         FROM department_salaries
         WHERE dept_name_normalized LIKE ?
         LIMIT 1`,
        [`%${departmentBaseName}%`]
      );
    }

    if (!salaryRow) {
      return null;
    }

    // Mevcut kart yapısıyla uyumlu format döndür
    return {
      careerGroupId: null,
      careerGroupName: salaryRow.sector || 'Genel',
      avgMinSalary: salaryRow.min_salary,
      avgSalary: salaryRow.avg_salary,
      avgMaxSalary: salaryRow.max_salary,
      jobs: [],
      workArea: salaryRow.work_area,
      eduLevel: salaryRow.edu_level,
      salaryRangeRaw: salaryRow.salary_range_raw,
      confidenceLevel: 'Yüksek',
      message: null,
    };
  } catch (error) {
    console.error('Maaş bilgisi alınamadı:', error);
    // department_salaries tablosu yoksa eski sisteme fallback
    return await getSalaryByDepartmentLegacy(departmentBaseName);
  }
}

/**
 * Eski sistem fallback - career_groups/job_salaries tabloları üzerinden
 * @param {string} departmentBaseName
 * @returns {Promise<object|null>}
 */
async function getSalaryByDepartmentLegacy(departmentBaseName) {
  try {
    if (!departmentBaseName) return null;

    const department = await getFirst(
      `SELECT d.id, d.base_name, d.career_group_id,
              cg.name as career_group_name
       FROM departments d
       LEFT JOIN career_groups cg ON d.career_group_id = cg.id
       WHERE d.base_name = ? OR d.normalized_name LIKE ?`,
      [departmentBaseName, `%${departmentBaseName}%`]
    );

    if (!department || !department.career_group_id) {
      return null;
    }

    return await getSalaryByCareerGroup(
      department.career_group_id,
      department.career_group_name
    );
  } catch (error) {
    console.error('Legacy maaş bilgisi alınamadı:', error);
    return null;
  }
}

/**
 * Bölüm adını normalize eder - parantez içini kaldırır
 * @param {string} name - Bölüm adı
 * @returns {string} Normalize edilmiş ad
 */
function normalizeDeptName(name) {
  if (!name) return '';
  return name.replace(/\s*\([^)]*\)\s*/g, '').trim();
}

/**
 * Kariyer grubu ID'sine göre maaş bilgisi getirir
 * @param {number} careerGroupId - Kariyer grubu ID
 * @param {string} [careerGroupName] - Kariyer grubu adı (opsiyonel)
 * @returns {Promise<object|null>} Maaş bilgileri
 */
export async function getSalaryByCareerGroup(careerGroupId, careerGroupName) {
  try {
    if (!careerGroupId) return null;

    // Kariyer grubu adını al (verilmediyse)
    if (!careerGroupName) {
      const group = await getFirst(
        'SELECT name as group_name FROM career_groups WHERE id = ?',
        [careerGroupId]
      );
      careerGroupName = group?.group_name || 'Bilinmiyor';
    }

    // İş maaşlarını getir
    const jobs = await getAll(
      `SELECT job_title, min_salary, avg_salary, max_salary, experience_level, NULL as source
       FROM job_salaries
       WHERE career_group_id = ?
       ORDER BY avg_salary DESC`,
      [careerGroupId]
    );

    if (!jobs || jobs.length === 0) {
      return {
        careerGroupId,
        careerGroupName,
        avgMinSalary: null,
        avgSalary: null,
        avgMaxSalary: null,
        jobs: [],
        confidenceLevel: 'Düşük',
        message: 'Bu kariyer grubu için maaş verisi bulunamadı.',
      };
    }

    // Ortalama maaşları hesapla
    let totalMin = 0;
    let totalAvg = 0;
    let totalMax = 0;
    let validCount = 0;

    jobs.forEach((job) => {
      if (job.avg_salary) {
        totalMin += job.min_salary || job.avg_salary * 0.8;
        totalAvg += job.avg_salary;
        totalMax += job.max_salary || job.avg_salary * 1.2;
        validCount++;
      }
    });

    const avgMinSalary = validCount > 0 ? Math.round(totalMin / validCount) : null;
    const avgSalary = validCount > 0 ? Math.round(totalAvg / validCount) : null;
    const avgMaxSalary = validCount > 0 ? Math.round(totalMax / validCount) : null;

    // Güven seviyesini belirle
    let confidenceLevel;
    if (validCount >= 5) {
      confidenceLevel = 'Yüksek';
    } else if (validCount >= 3) {
      confidenceLevel = 'Orta';
    } else {
      confidenceLevel = 'Düşük';
    }

    return {
      careerGroupId,
      careerGroupName,
      avgMinSalary,
      avgSalary,
      avgMaxSalary,
      jobs: jobs.map((job) => ({
        title: job.job_title,
        minSalary: job.min_salary,
        avgSalary: job.avg_salary,
        maxSalary: job.max_salary,
        experienceLevel: job.experience_level,
        source: job.source,
      })),
      confidenceLevel,
      message: null,
    };
  } catch (error) {
    console.error('Kariyer grubu maaş bilgisi alınamadı:', error);
    return null;
  }
}

/**
 * Maaş miktarını Türk lirası formatında gösterir
 * @param {number} amount - Maaş miktarı
 * @returns {string} Formatlanmış maaş
 */
export function formatSalary(amount) {
  if (!amount && amount !== 0) return '-';

  // Binlik ayracı nokta ile formatla
  const formatted = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  return `${formatted} TL`;
}

/**
 * Güven seviyesine göre renk döndürür
 * @param {string} level - Güven seviyesi
 * @returns {string} Renk kodu
 */
export function getConfidenceColor(level) {
  switch (level) {
    case 'Yüksek':
      return '#4CAF50';
    case 'Orta':
      return '#FFC107';
    case 'Düşük':
      return '#FF9800';
    default:
      return '#999999';
  }
}
