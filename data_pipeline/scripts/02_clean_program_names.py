"""
02_clean_program_names.py
Program adlarını temizler, burs ve öğretim türü bilgilerini çıkarır.
Temizlenmiş veriyi programs_cleaned.csv olarak kaydeder.
"""

import os
import re
import pandas as pd

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROCESSED_DIR = os.path.join(BASE_DIR, "processed")
GIRIS_DOSYASI = os.path.join(PROCESSED_DIR, "programs.csv")
CIKIS_DOSYASI = os.path.join(PROCESSED_DIR, "programs_cleaned.csv")

# Burs kalıpları (regex)
BURS_KALIPLARI = [
    (r"\(%100\s*[İi]ndirimli\)", "%100 İndirimli"),
    (r"\(%75\s*[İi]ndirimli\)", "%75 İndirimli"),
    (r"\(%50\s*[İi]ndirimli\)", "%50 İndirimli"),
    (r"\(%25\s*[İi]ndirimli\)", "%25 İndirimli"),
    (r"\([Bb]urslu\)", "Burslu"),
    (r"\([Üü]cretli\)", "Ücretli"),
    (r"\(%100\s*[Bb]urslu\)", "Burslu"),
]

# Öğretim türü kalıpları
OGRETIM_KALIPLARI = [
    (r"\([İi]\.?[Öö]\.?\)", "İkinci Öğretim"),
    (r"\([İi]kinci\s+[Öö]ğretim\)", "İkinci Öğretim"),
    (r"\([Uu]zaktan\s+[Öö]ğretim\)", "Uzaktan Öğretim"),
    (r"\(KKTC\s+[Uu]yruklu\)", "KKTC Uyruklu"),
    (r"\([Aa]çık[öo]ğretim\)", "Açıköğretim"),
]


def turkce_karakterleri_normalize_et(metin):
    """Türkçe karakterleri koruyarak metni normalize eder."""
    if not isinstance(metin, str):
        return metin
    # Baştaki ve sondaki boşlukları temizle
    metin = metin.strip()
    # Çoklu boşlukları tekle
    metin = re.sub(r"\s+", " ", metin)
    return metin


def burs_bilgisi_cikar(program_adi, mevcut_burs):
    """Program adından burs bilgisini çıkarır."""
    if not isinstance(program_adi, str):
        return program_adi, mevcut_burs

    burs = mevcut_burs if isinstance(mevcut_burs, str) and mevcut_burs != "Yok" else None
    temiz_ad = program_adi

    for kalip, burs_tipi in BURS_KALIPLARI:
        if re.search(kalip, program_adi):
            burs = burs_tipi
            temiz_ad = re.sub(kalip, "", temiz_ad).strip()
            break

    # Burs bulunamadıysa mevcut değeri koru veya "Yok" ata
    if burs is None:
        burs = mevcut_burs if isinstance(mevcut_burs, str) else "Yok"

    return temiz_ad, burs


def ogretim_turu_cikar(program_adi, mevcut_tur):
    """Program adından öğretim türünü çıkarır."""
    if not isinstance(program_adi, str):
        return program_adi, mevcut_tur

    tur = None
    temiz_ad = program_adi

    for kalip, tur_adi in OGRETIM_KALIPLARI:
        if re.search(kalip, program_adi):
            tur = tur_adi
            temiz_ad = re.sub(kalip, "", temiz_ad).strip()
            break

    # Tür bulunamadıysa mevcut değeri koru veya "Normal Öğretim" ata
    if tur is None:
        tur = mevcut_tur if isinstance(mevcut_tur, str) and mevcut_tur != "" else "Normal Öğretim"

    return temiz_ad, tur


def programlari_temizle(df):
    """Program verilerini temizler ve normalize eder."""
    df_temiz = df.copy()

    print(f"\n[LISTE] TEMİZLEME ÖNCESİ:")
    print(f"  Toplam program sayısı: {len(df_temiz)}")
    print(f"  Sütunlar: {', '.join(df_temiz.columns.tolist())}")
    print(f"\n  Ham veriler:")
    for _, satir in df_temiz.iterrows():
        print(f"    [{satir['id']}] {satir['program_name_raw']} | Burs: {satir.get('scholarship_type', 'N/A')} | Öğretim: {satir.get('education_type', 'N/A')}")

    # 1. Program adlarını normalize et
    df_temiz["program_name_raw"] = df_temiz["program_name_raw"].apply(turkce_karakterleri_normalize_et)
    df_temiz["department_base_name"] = df_temiz["department_base_name"].apply(turkce_karakterleri_normalize_et)

    # 2. Burs bilgisini çıkar
    for idx in df_temiz.index:
        program_adi = df_temiz.at[idx, "program_name_raw"]
        mevcut_burs = df_temiz.at[idx, "scholarship_type"]
        temiz_ad, burs = burs_bilgisi_cikar(program_adi, mevcut_burs)
        df_temiz.at[idx, "program_name_raw"] = temiz_ad
        df_temiz.at[idx, "scholarship_type"] = burs

    # 3. Öğretim türünü çıkar
    for idx in df_temiz.index:
        program_adi = df_temiz.at[idx, "program_name_raw"]
        mevcut_tur = df_temiz.at[idx, "education_type"]
        temiz_ad, tur = ogretim_turu_cikar(program_adi, mevcut_tur)
        df_temiz.at[idx, "program_name_raw"] = temiz_ad
        df_temiz.at[idx, "education_type"] = tur

    # 4. Son temizlik - tekrar normalize et
    df_temiz["program_name_raw"] = df_temiz["program_name_raw"].apply(turkce_karakterleri_normalize_et)

    print(f"\n[LISTE] TEMİZLEME SONRASI:")
    print(f"  Toplam program sayısı: {len(df_temiz)}")
    print(f"\n  Temizlenmiş veriler:")
    for _, satir in df_temiz.iterrows():
        print(f"    [{satir['id']}] {satir['program_name_raw']} | Burs: {satir['scholarship_type']} | Öğretim: {satir['education_type']}")

    return df_temiz


def main():
    """Ana fonksiyon - program adlarını temizler."""
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Program Adı Temizleme")
    print("=" * 60)

    # CSV dosyasını oku
    if not os.path.exists(GIRIS_DOSYASI):
        print(f"\n[HATA] HATA: Giriş dosyası bulunamadı: {GIRIS_DOSYASI}")
        return

    print(f"\n[KLASOR] Giriş dosyası : {GIRIS_DOSYASI}")
    print(f"[KLASOR] Çıkış dosyası : {CIKIS_DOSYASI}")

    df = pd.read_csv(GIRIS_DOSYASI, encoding="utf-8")

    # Temizleme işlemini uygula
    df_temiz = programlari_temizle(df)

    # Temizlenmiş veriyi kaydet
    df_temiz.to_csv(CIKIS_DOSYASI, index=False, encoding="utf-8")
    print(f"\n[BASARILI] Temizlenmiş veri kaydedildi: {CIKIS_DOSYASI}")

    # Karşılaştırma tablosu
    print(f"\n{'='*60}")
    print(f"  KARŞILAŞTIRMA")
    print(f"{'='*60}")
    df_orijinal = pd.read_csv(GIRIS_DOSYASI, encoding="utf-8")
    for i in range(len(df_orijinal)):
        orijinal = df_orijinal.iloc[i]["program_name_raw"]
        temiz = df_temiz.iloc[i]["program_name_raw"]
        degisim = "-> DEĞİŞTİ" if orijinal != temiz else "-> AYNI"
        print(f"  [{i+1}] '{orijinal}' {degisim} '{temiz}'")

    print(f"\n[BASARILI] Program adı temizleme işlemi tamamlandı.")


if __name__ == "__main__":
    main()
