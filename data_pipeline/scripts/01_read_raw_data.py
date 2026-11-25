"""
01_read_raw_data.py
Tüm CSV dosyalarını processed/ dizininden okur ve temel bilgileri ekrana yazdırır.
"""

import os
import sys
import pandas as pd

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DIR = os.path.join(BASE_DIR, "processed")

# Okunacak CSV dosyalarının listesi
CSV_DOSYALARI = [
    "universities.csv",
    "programs.csv",
    "program_scores.csv",
    "career_groups.csv",
    "departments.csv",
    "job_salaries.csv",
]


def dosya_kontrol(dosya_adi):
    """Dosyanın var olup olmadığını kontrol eder."""
    dosya_yolu = os.path.join(PROCESSED_DIR, dosya_adi)
    mevcut = os.path.exists(dosya_yolu)
    durum = "[OK] MEVCUT" if mevcut else "[X] BULUNAMADI"
    print(f"  {dosya_adi}: {durum}")
    return mevcut


def csv_oku_ve_goruntule(dosya_adi):
    """CSV dosyasını okur ve temel bilgileri yazdırır."""
    dosya_yolu = os.path.join(PROCESSED_DIR, dosya_adi)

    try:
        df = pd.read_csv(dosya_yolu, encoding="utf-8")

        print(f"\n{'='*60}")
        print(f"[DOSYA] Dosya: {dosya_adi}")
        print(f"{'='*60}")
        print(f"  Satır sayısı : {len(df)}")
        print(f"  Sütun sayısı : {len(df.columns)}")
        print(f"  Sütunlar     : {', '.join(df.columns.tolist())}")
        print(f"\n  Veri Tipleri:")
        for sutun, tip in df.dtypes.items():
            print(f"    - {sutun}: {tip}")

        print(f"\n  İlk {min(5, len(df))} satır:")
        print(df.head().to_string(index=False))

        # Eksik değer kontrolü
        eksik = df.isnull().sum()
        eksik_var = eksik[eksik > 0]
        if len(eksik_var) > 0:
            print(f"\n  [UYARI] Eksik değerler:")
            for sutun, sayi in eksik_var.items():
                print(f"    - {sutun}: {sayi} eksik")
        else:
            print(f"\n  [OK] Eksik değer yok.")

        return df

    except FileNotFoundError:
        print(f"\n[HATA] HATA: {dosya_adi} dosyası bulunamadı!")
        return None
    except Exception as e:
        print(f"\n[HATA] HATA: {dosya_adi} okunurken hata oluştu: {e}")
        return None


def main():
    """Ana fonksiyon - tüm CSV dosyalarını okur ve görüntüler."""
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Veri Okuma Aracı")
    print("=" * 60)
    print(f"\nTemel Dizin   : {BASE_DIR}")
    print(f"Veri Dizini   : {PROCESSED_DIR}")

    # Dizin kontrolü
    if not os.path.exists(PROCESSED_DIR):
        print(f"\n[HATA] HATA: processed/ dizini bulunamadı: {PROCESSED_DIR}")
        sys.exit(1)

    # Dosya varlık kontrolü
    print(f"\n[KLASOR] Dosya Varlık Kontrolü:")
    mevcut_dosyalar = []
    for dosya in CSV_DOSYALARI:
        if dosya_kontrol(dosya):
            mevcut_dosyalar.append(dosya)

    print(f"\n  Toplam: {len(mevcut_dosyalar)}/{len(CSV_DOSYALARI)} dosya mevcut")

    # Her CSV dosyasını oku ve görüntüle
    veriler = {}
    for dosya in mevcut_dosyalar:
        df = csv_oku_ve_goruntule(dosya)
        if df is not None:
            veriler[dosya] = df

    # Özet bilgi
    print(f"\n{'='*60}")
    print(f"  ÖZET")
    print(f"{'='*60}")
    print(f"  Okunan dosya sayısı: {len(veriler)}")
    for dosya, df in veriler.items():
        print(f"    - {dosya}: {len(df)} satır, {len(df.columns)} sütun")

    print(f"\n[BASARILI] Veri okuma işlemi tamamlandı.")


if __name__ == "__main__":
    main()
