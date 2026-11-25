"""
06_import_city_profiles.py
processed/city_profiles_cleaned.csv dosyasındaki şehir profilleri verilerini
SQLite veritabanına aktarır. Öncesinde city_profiles tablosunu oluşturur.
"""

import os
import sqlite3
import pandas as pd

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DIR = os.path.join(BASE_DIR, "processed")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")
CSV_DOSYASI = os.path.join(PROCESSED_DIR, "city_profiles_cleaned.csv")

def create_table(cursor):
    """city_profiles tablosunu oluşturur."""
    sql = """
    CREATE TABLE IF NOT EXISTS city_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        city_name TEXT NOT NULL UNIQUE,
        cost_level TEXT,
        rent_level TEXT,
        transportation TEXT,
        student_life_level TEXT,
        climate TEXT,
        summary TEXT,
        source_note TEXT,
        updated_year INTEGER
    );
    """
    cursor.execute(sql)
    print("  [OK] city_profiles tablosu oluşturuldu/kontrol edildi.")

def import_data(conn, cursor):
    """CSV verisini tabloya aktarır."""
    if not os.path.exists(CSV_DOSYASI):
        print(f"  [X] HATA: Dosya bulunamadı: {CSV_DOSYASI}")
        return 0

    df = pd.read_csv(CSV_DOSYASI, encoding="utf-8")

    # NaN değerleri None'a çevir (SQLite uyumluluğu için)
    df = df.where(pd.notnull(df), None)

    # Eklenmesi beklenen sütunlar
    sutunlar = [
        "city_name", "cost_level", "rent_level", "transportation",
        "student_life_level", "climate", "summary", "source_note", "updated_year"
    ]

    # Gerekli sütunların CSV'de olup olmadığını kontrol et
    mevcut_sutunlar = [s for s in sutunlar if s in df.columns]

    # INSERT OR REPLACE sorgusu
    yer_tutucular = ", ".join(["?" for _ in mevcut_sutunlar])
    sutun_isimleri = ", ".join(mevcut_sutunlar)
    sql = f"INSERT OR REPLACE INTO city_profiles ({sutun_isimleri}) VALUES ({yer_tutucular})"

    eklenen_sayisi = 0
    for _, satir in df.iterrows():
        try:
            degerler = tuple(satir[s] for s in mevcut_sutunlar)
            cursor.execute(sql, degerler)
            eklenen_sayisi += 1
        except sqlite3.Error as e:
            print(f"    [UYARI] Satır ekleme hatası: {e}")
            print(f"      Veri: {satir.get('city_name', 'Bilinmeyen')}")

    return eklenen_sayisi

def main():
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Şehir Profilleri Aktarımı")
    print("=" * 60)

    if not os.path.exists(DB_DOSYASI):
        print(f"\n[HATA] Veritabanı bulunamadı: {DB_DOSYASI}")
        print("  Önce 03_create_tables.py betiğini çalıştırdığınızdan emin olun.")
        return

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # 1. Tabloyu oluştur
    create_table(cursor)

    # 2. Verileri aktar
    print("\n  Veriler aktarılıyor...")
    eklenen = import_data(conn, cursor)

    # 3. Kaydet ve kapat
    conn.commit()
    print(f"\n[OK] İşlem tamamlandı. Toplam {eklenen} şehir profili eklendi.")

    conn.close()

if __name__ == "__main__":
    main()
