"""
03_create_tables.py
SQLite veritabanını oluşturur ve tüm tabloları tanımlar.
Çıktı: output/app_database.sqlite
"""

import os
import sqlite3

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")


# Tablo tanımları
TABLO_TANIMLARI = {
    "universities": """
        CREATE TABLE IF NOT EXISTS universities (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            city TEXT NOT NULL,
            type TEXT NOT NULL
        );
    """,
    "career_groups": """
        CREATE TABLE IF NOT EXISTS career_groups (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL UNIQUE
        );
    """,
    "departments": """
        CREATE TABLE IF NOT EXISTS departments (
            id INTEGER PRIMARY KEY,
            base_name TEXT NOT NULL,
            normalized_name TEXT NOT NULL UNIQUE,
            career_group_id INTEGER,
            description TEXT,
            FOREIGN KEY (career_group_id) REFERENCES career_groups(id)
        );
    """,
    "programs": """
        CREATE TABLE IF NOT EXISTS programs (
            id INTEGER PRIMARY KEY,
            university_id INTEGER NOT NULL,
            program_name_raw TEXT NOT NULL,
            department_base_name TEXT NOT NULL,
            score_type TEXT NOT NULL,
            language TEXT DEFAULT 'Türkçe',
            scholarship_type TEXT DEFAULT 'Yok',
            education_type TEXT DEFAULT 'Normal Öğretim',
            FOREIGN KEY (university_id) REFERENCES universities(id)
        );
    """,
    "program_scores": """
        CREATE TABLE IF NOT EXISTS program_scores (
            id INTEGER PRIMARY KEY,
            program_id INTEGER NOT NULL,
            year INTEGER NOT NULL,
            quota INTEGER,
            base_score REAL,
            success_rank INTEGER,
            FOREIGN KEY (program_id) REFERENCES programs(id)
        );
    """,
    "job_salaries": """
        CREATE TABLE IF NOT EXISTS job_salaries (
            id INTEGER PRIMARY KEY,
            career_group_id INTEGER NOT NULL,
            job_title TEXT NOT NULL,
            experience_level TEXT,
            min_salary REAL,
            avg_salary REAL,
            max_salary REAL,
            year INTEGER,
            confidence_level TEXT DEFAULT 'Orta',
            FOREIGN KEY (career_group_id) REFERENCES career_groups(id)
        );
    """,
    "favorites": """
        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id INTEGER NOT NULL,
            added_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (program_id) REFERENCES programs(id)
        );
    """,
    "preference_list": """
        CREATE TABLE IF NOT EXISTS preference_list (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id INTEGER NOT NULL,
            rank_order INTEGER NOT NULL,
            added_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (program_id) REFERENCES programs(id)
        );
    """,
}

# İndeks tanımları
INDEKS_TANIMLARI = [
    ("idx_programs_university_id", "programs", "university_id"),
    ("idx_programs_score_type", "programs", "score_type"),
    ("idx_program_scores_program_id", "program_scores", "program_id"),
    ("idx_departments_career_group_id", "departments", "career_group_id"),
    ("idx_job_salaries_career_group_id", "job_salaries", "career_group_id"),
]


def veritabani_olustur():
    """SQLite veritabanını ve tabloları oluşturur."""
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Veritabanı Oluşturma")
    print("=" * 60)

    # Çıktı dizinini oluştur
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)
        print(f"\n Çıktı dizini oluşturuldu: {OUTPUT_DIR}")

    # Mevcut veritabanını kontrol et
    if os.path.exists(DB_DOSYASI):
        print(f"\n[UYARI] Mevcut veritabanı bulundu, yeniden oluşturulacak: {DB_DOSYASI}")
        os.remove(DB_DOSYASI)

    print(f"\n[KLASOR] Veritabanı yolu: {DB_DOSYASI}")

    # Veritabanı bağlantısı
    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # Yabancı anahtarları etkinleştir
    cursor.execute("PRAGMA foreign_keys = ON;")
    print(f"\n[OK] Yabancı anahtarlar etkinleştirildi (PRAGMA foreign_keys = ON)")

    # Tabloları oluştur
    print(f"\n{'-'*60}")
    print(f"  TABLOLAR OLUŞTURULUYOR")
    print(f"{'-'*60}")

    for tablo_adi, sql in TABLO_TANIMLARI.items():
        try:
            cursor.execute(sql)
            print(f"  [OK] Tablo oluşturuldu: {tablo_adi}")
        except sqlite3.Error as e:
            print(f"  [X] HATA - {tablo_adi}: {e}")

    # İndeksleri oluştur
    print(f"\n{'-'*60}")
    print(f"  İNDEKSLER OLUŞTURULUYOR")
    print(f"{'-'*60}")

    for indeks_adi, tablo, sutun in INDEKS_TANIMLARI:
        try:
            sql = f"CREATE INDEX IF NOT EXISTS {indeks_adi} ON {tablo}({sutun});"
            cursor.execute(sql)
            print(f"  [OK] İndeks oluşturuldu: {indeks_adi} ({tablo}.{sutun})")
        except sqlite3.Error as e:
            print(f"  [X] HATA - {indeks_adi}: {e}")

    # Değişiklikleri kaydet
    conn.commit()

    # Doğrulama - tablo listesini al
    print(f"\n{'-'*60}")
    print(f"  DOĞRULAMA")
    print(f"{'-'*60}")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
    tablolar = cursor.fetchall()
    print(f"\n  Oluşturulan tablolar ({len(tablolar)} adet):")
    for tablo in tablolar:
        print(f"    - {tablo[0]}")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name;")
    indeksler = cursor.fetchall()
    print(f"\n  Oluşturulan indeksler ({len(indeksler)} adet):")
    for indeks in indeksler:
        print(f"    - {indeks[0]}")

    conn.close()

    print(f"\n[BASARILI] Veritabanı başarıyla oluşturuldu: {DB_DOSYASI}")
    print(f"  Toplam tablo sayısı  : {len(tablolar)}")
    print(f"  Toplam indeks sayısı : {len(indeksler)}")


if __name__ == "__main__":
    veritabani_olustur()
