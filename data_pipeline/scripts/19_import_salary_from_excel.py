# -*- coding: utf-8 -*-
"""
Excel'deki tüm bölüm maaş verilerini SQLite veritabanına yükler.
Yeni department_salaries tablosu oluşturur ve programlarla eşleştirir.
"""
import openpyxl
import sqlite3
import os
import re

# Yollar
script_dir = os.path.dirname(os.path.abspath(__file__))
excel_path = os.path.join(script_dir, '..', 'raw', 'salary', 'Tum_Bolumler_Maas_Rehberi_2026.xlsx')
db_path = os.path.join(script_dir, '..', '..', 'mobile_app', 'assets', 'database', 'app_database_v3.sqlite')

print(f"Excel: {excel_path}")
print(f"DB: {db_path}")
print(f"DB var mı: {os.path.exists(db_path)}")
print(f"Excel var mı: {os.path.exists(excel_path)}")

# Excel'den verileri oku
wb = openpyxl.load_workbook(excel_path)
ws = wb[wb.sheetnames[0]]

def parse_salary_range(salary_str):
    """Maaş aralığı string'ini min ve max değerlere çevir.
    Örnek: '45.000 TL - 150.000+ TL' -> (45000, 150000)
    """
    if not salary_str:
        return None, None

    # TL ve + işaretlerini kaldır
    cleaned = salary_str.replace('TL', '').replace('+', '').strip()

    # Aralığı ayır
    parts = cleaned.split('-')
    if len(parts) != 2:
        return None, None

    try:
        min_str = parts[0].strip().replace('.', '')
        max_str = parts[1].strip().replace('.', '')
        min_salary = int(min_str)
        max_salary = int(max_str)
        return min_salary, max_salary
    except (ValueError, IndexError):
        return None, None

def normalize_dept_name(name):
    """Bölüm adını normalize et - parantez içini kaldır."""
    if not name:
        return name
    # Parantez içini kaldır (Açıköğretim, şehir adı, vs.)
    normalized = re.sub(r'\s*\([^)]*\)\s*', '', name).strip()
    return normalized

# Excel verilerini topla
excel_data = []
for row in ws.iter_rows(min_row=2, values_only=True):
    edu_level, dept_name, sector, work_area, salary_range = row
    if dept_name and salary_range:
        min_sal, max_sal = parse_salary_range(salary_range)
        if min_sal is not None and max_sal is not None:
            avg_sal = (min_sal + max_sal) // 2
            excel_data.append({
                'dept_name': dept_name.strip(),
                'edu_level': edu_level.strip() if edu_level else '',
                'sector': sector.strip() if sector else '',
                'work_area': work_area.strip() if work_area else '',
                'min_salary': min_sal,
                'avg_salary': avg_sal,
                'max_salary': max_sal,
                'salary_range_raw': salary_range.strip()
            })

print(f"\nExcel'den okunan kayıt sayısı: {len(excel_data)}")
print(f"Örnek veri: {excel_data[0]}")
print(f"Örnek veri: {excel_data[-1]}")

# DB bağlantısı
conn = sqlite3.connect(db_path)
cur = conn.cursor()

# Yeni tablo oluştur
cur.execute("DROP TABLE IF EXISTS department_salaries")
cur.execute("""
    CREATE TABLE department_salaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dept_name TEXT NOT NULL,
        dept_name_normalized TEXT NOT NULL,
        edu_level TEXT,
        sector TEXT,
        work_area TEXT,
        min_salary INTEGER,
        avg_salary INTEGER,
        max_salary INTEGER,
        salary_range_raw TEXT,
        year INTEGER DEFAULT 2026
    )
""")
print("\ndepartment_salaries tablosu oluşturuldu.")

# Verileri ekle
inserted = 0
for item in excel_data:
    normalized = normalize_dept_name(item['dept_name'])
    cur.execute("""
        INSERT INTO department_salaries
        (dept_name, dept_name_normalized, edu_level, sector, work_area, min_salary, avg_salary, max_salary, salary_range_raw)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        item['dept_name'],
        normalized,
        item['edu_level'],
        item['sector'],
        item['work_area'],
        item['min_salary'],
        item['avg_salary'],
        item['max_salary'],
        item['salary_range_raw']
    ))
    inserted += 1

conn.commit()
print(f"Eklenen kayıt sayısı: {inserted}")

# dept_name_normalized üzerinde index oluştur
cur.execute("CREATE INDEX IF NOT EXISTS idx_dept_salary_name ON department_salaries(dept_name_normalized)")
cur.execute("CREATE INDEX IF NOT EXISTS idx_dept_salary_name_exact ON department_salaries(dept_name)")
print("İndexler oluşturuldu.")

# DB'deki program bölüm adlarıyla eşleştirme testi
cur.execute("SELECT DISTINCT department_base_name FROM programs")
db_departments = [r[0] for r in cur.fetchall()]

matched = 0
unmatched = 0
matched_via_normalize = 0

for db_dept in db_departments:
    # Tam eşleşme
    cur.execute("SELECT id FROM department_salaries WHERE dept_name = ?", (db_dept,))
    if cur.fetchone():
        matched += 1
        continue

    # Normalize edilmiş eşleşme
    normalized = normalize_dept_name(db_dept)
    cur.execute("SELECT id FROM department_salaries WHERE dept_name_normalized = ? OR dept_name = ?", (normalized, normalized))
    if cur.fetchone():
        matched_via_normalize += 1
        continue

    unmatched += 1

total = len(db_departments)
print(f"\n=== Eşleştirme Sonuçları ===")
print(f"Toplam DB bölüm: {total}")
print(f"Tam eşleşen: {matched} ({matched/total*100:.1f}%)")
print(f"Normalize ile eşleşen: {matched_via_normalize} ({matched_via_normalize/total*100:.1f}%)")
print(f"Toplam eşleşen: {matched + matched_via_normalize} ({(matched+matched_via_normalize)/total*100:.1f}%)")
print(f"Eşleşmeyen: {unmatched} ({unmatched/total*100:.1f}%)")

# Doğrulama
cur.execute("SELECT COUNT(*) FROM department_salaries")
print(f"\nVeritabanında toplam department_salaries kayıt: {cur.fetchone()[0]}")

# Birkaç sorgu test et
print("\n=== Sorgu testleri ===")
test_names = ['Bilgisayar Mühendisliği', 'Tıp', 'Hukuk', 'İşletme', 'Psikoloji']
for name in test_names:
    cur.execute("""
        SELECT dept_name, sector, work_area, min_salary, avg_salary, max_salary
        FROM department_salaries
        WHERE dept_name = ? OR dept_name_normalized = ?
        LIMIT 1
    """, (name, name))
    row = cur.fetchone()
    if row:
        print(f"  ✓ {row[0]}: {row[3]:,} - {row[4]:,} - {row[5]:,} TL | Sektör: {row[1]}")
    else:
        print(f"  ✗ {name}: Bulunamadı")

conn.close()
print("\nİşlem tamamlandı!")
