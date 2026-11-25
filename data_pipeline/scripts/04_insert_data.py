"""
04_insert_data.py
CSV dosyalarından verileri okuyup SQLite veritabanına yazar.
Yabancı anahtar kısıtlamalarına uygun sırayla ekleme yapar.
"""

import os
import sqlite3
import pandas as pd

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DIR = os.path.join(BASE_DIR, "processed")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

# Ekleme sırası (yabancı anahtar bağımlılıkları dikkate alınır)
# Her eleman: (csv_dosyası, tablo_adı, sütun_listesi)
EKLEME_SIRASI = [
    (
        "universities.csv",
        "universities",
        ["id", "name", "city", "type"],
    ),
    (
        "career_groups.csv",
        "career_groups",
        ["id", "name"],
    ),
    (
        "departments.csv",
        "departments",
        ["id", "base_name", "normalized_name", "career_group_id", "description"],
    ),
    (
        "programs.csv",
        "programs",
        ["id", "university_id", "program_name_raw", "department_base_name",
         "score_type", "language", "scholarship_type", "education_type"],
    ),
    (
        "program_scores.csv",
        "program_scores",
        ["id", "program_id", "year", "quota", "base_score", "success_rank"],
    ),
    (
        "job_salaries.csv",
        "job_salaries",
        ["id", "career_group_id", "job_title", "experience_level",
         "min_salary", "avg_salary", "max_salary", "year", "confidence_level"],
    ),
]


def veri_ekle(conn, csv_dosyasi, tablo_adi, sutunlar):
    """CSV dosyasından veriyi okur ve ilgili tabloya yazar."""
    dosya_yolu = os.path.join(PROCESSED_DIR, csv_dosyasi)

    if not os.path.exists(dosya_yolu):
        print(f"  [X] Dosya bulunamadı: {csv_dosyasi}")
        return 0

    # CSV'yi oku
    df = pd.read_csv(dosya_yolu, encoding="utf-8")

    # Sadece beklenen sütunları al (varsa)
    mevcut_sutunlar = [s for s in sutunlar if s in df.columns]
    df = df[mevcut_sutunlar]

    # NaN değerleri None'a çevir (SQLite uyumluluğu için)
    df = df.where(pd.notnull(df), None)

    # INSERT OR REPLACE sorgusu oluştur
    yer_tutucular = ", ".join(["?" for _ in mevcut_sutunlar])
    sutun_isimleri = ", ".join(mevcut_sutunlar)
    sql = f"INSERT OR REPLACE INTO {tablo_adi} ({sutun_isimleri}) VALUES ({yer_tutucular})"

    # Verileri ekle
    cursor = conn.cursor()
    eklenen_sayisi = 0
    for _, satir in df.iterrows():
        try:
            degerler = tuple(satir[s] for s in mevcut_sutunlar)
            # Python int/float tiplerini düzelt
            degerler = tuple(
                int(v) if isinstance(v, (float,)) and v == int(v) and s != "base_score" and s != "min_salary" and s != "avg_salary" and s != "max_salary"
                else v
                for v, s in zip(degerler, mevcut_sutunlar)
            )
            cursor.execute(sql, degerler)
            eklenen_sayisi += 1
        except sqlite3.Error as e:
            print(f"    [UYARI] Satır ekleme hatası ({tablo_adi}): {e}")
            print(f"      Veri: {dict(zip(mevcut_sutunlar, satir.tolist()))}")

    return eklenen_sayisi


def main():
    """Ana fonksiyon - CSV verilerini veritabanına yazar."""
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Veri Ekleme")
    print("=" * 60)
    print(f"\nVeri dizini      : {PROCESSED_DIR}")
    print(f"Veritabanı yolu  : {DB_DOSYASI}")

    # Veritabanı kontrolü
    if not os.path.exists(DB_DOSYASI):
        print(f"\n[HATA] HATA: Veritabanı bulunamadı: {DB_DOSYASI}")
        print(f"  Önce 03_create_tables.py betiğini çalıştırın.")
        return

    # Veritabanı bağlantısı
    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # Yabancı anahtarları etkinleştir
    cursor.execute("PRAGMA foreign_keys = ON;")
    print(f"\n[OK] Yabancı anahtarlar etkinleştirildi")

    # Verileri sırayla ekle
    print(f"\n{'-'*60}")
    print(f"  VERİLER EKLENİYOR")
    print(f"{'-'*60}")

    toplam_eklenen = 0
    for csv_dosyasi, tablo_adi, sutunlar in EKLEME_SIRASI:
        eklenen = veri_ekle(conn, csv_dosyasi, tablo_adi, sutunlar)
        toplam_eklenen += eklenen
        durum = "[OK]" if eklenen > 0 else "[X]"
        print(f"  {durum} {tablo_adi}: {eklenen} satır eklendi (kaynak: {csv_dosyasi})")

    # Değişiklikleri kaydet
    conn.commit()
    print(f"\n[OK] Tüm değişiklikler kaydedildi (commit)")

    # Doğrulama - tablo satır sayıları
    print(f"\n{'-'*60}")
    print(f"  DOĞRULAMA - Tablo Satır Sayıları")
    print(f"{'-'*60}")

    for _, tablo_adi, _ in EKLEME_SIRASI:
        cursor.execute(f"SELECT COUNT(*) FROM {tablo_adi};")
        sayi = cursor.fetchone()[0]
        print(f"  {tablo_adi}: {sayi} satır")

    conn.close()

    print(f"\n[BASARILI] Veri ekleme işlemi tamamlandı.")
    print(f"  Toplam eklenen satır sayısı: {toplam_eklenen}")


if __name__ == "__main__":
    main()
