# -*- coding: utf-8 -*-
"""
09_fix_university_cities.py
Universities ve programs tablolarındaki boş/geçersiz şehir verilerini düzeltir.
"""

import os
import sqlite3
import re

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "output", "app_database.sqlite")
LOG_DIR = os.path.join(BASE_DIR, "logs")
LOG_PATH = os.path.join(LOG_DIR, "university_city_missing.log")

# Türkiye 81 Şehir Listesi
CITIES = [
    "Adana", "Adıyaman", "Afyonkarahisar", "Ağrı", "Amasya", "Ankara", "Antalya", "Artvin", "Aydın",
    "Balıkesir", "Bilecik", "Bingöl", "Bitlis", "Bolu", "Burdur", "Bursa", "Çanakkale", "Çankırı",
    "Çorum", "Denizli", "Diyarbakır", "Edirne", "Elazığ", "Erzincan", "Erzurum", "Eskişehir",
    "Gaziantep", "Giresun", "Gümüşhane", "Hakkari", "Hatay", "Isparta", "Mersin", "İstanbul",
    "İzmir", "Kars", "Kastamonu", "Kayseri", "Kırklareli", "Kırşehir", "Kocaeli", "Konya",
    "Kütahya", "Malatya", "Manisa", "Kahramanmaraş", "Mardin", "Muğla", "Muş", "Nevşehir",
    "Niğde", "Ordu", "Rize", "Sakarya", "Samsun", "Siirt", "Sinop", "Sivas", "Tekirdağ",
    "Tokat", "Trabzon", "Tunceli", "Şanlıurfa", "Uşak", "Van", "Yozgat", "Zonguldak",
    "Aksaray", "Bayburt", "Karaman", "Kırıkkale", "Batman", "Şırnak", "Bartın", "Ardahan",
    "Iğdır", "Yalova", "Karabük", "Kilis", "Osmaniye", "Düzce"
]

# Manuel eşleştirme sözlüğü
MANUAL_MAP = {
    "ERCİYES ÜNİVERSİTESİ": "Kayseri",
    "FIRAT ÜNİVERSİTESİ": "Elazığ",
    "ATATÜRK ÜNİVERSİTESİ": "Erzurum",
    "SELÇUK ÜNİVERSİTESİ": "Konya",
    "NECMETTİN ERBAKAN ÜNİVERSİTESİ": "Konya",
    "EGE ÜNİVERSİTESİ": "İzmir",
    "DOKUZ EYLÜL ÜNİVERSİTESİ": "İzmir",
    "İZMİR YÜKSEK TEKNOLOJİ ENSTİTÜSÜ": "İzmir",
    "ORTA DOĞU TEKNİK ÜNİVERSİTESİ": "Ankara",
    "HACETTEPE ÜNİVERSİTESİ": "Ankara",
    "GAZİ ÜNİVERSİTESİ": "Ankara",
    "ANKARA ÜNİVERSİTESİ": "Ankara",
    "İSTANBUL TEKNİK ÜNİVERSİTESİ": "İstanbul",
    "BOĞAZİÇİ ÜNİVERSİTESİ": "İstanbul",
    "MARMARA ÜNİVERSİTESİ": "İstanbul",
    "YILDIZ TEKNİK ÜNİVERSİTESİ": "İstanbul",
    "GALATASARAY ÜNİVERSİTESİ": "İstanbul",
    "MİMAR SİNAN GÜZEL SANATLAR ÜNİVERSİTESİ": "İstanbul",
    "İSTANBUL ÜNİVERSİTESİ": "İstanbul",
    "İSTANBUL ÜNİVERSİTESİ-CERRAHPAŞA": "İstanbul",
    "BURSA ULUDAĞ ÜNİVERSİTESİ": "Bursa",
    "ÇUKUROVA ÜNİVERSİTESİ": "Adana",
    "AKDENİZ ÜNİVERSİTESİ": "Antalya",
    "KARADENİZ TEKNİK ÜNİVERSİTESİ": "Trabzon",
    "ONDOKUZ MAYIS ÜNİVERSİTESİ": "Samsun",
    "ANADOLU ÜNİVERSİTESİ": "Eskişehir",
    "ESKİŞEHİR TEKNİK ÜNİVERSİTESİ": "Eskişehir",
    "SAKARYA ÜNİVERSİTESİ": "Sakarya",
    "KOCAELİ ÜNİVERSİTESİ": "Kocaeli",
    "GEBZE TEKNİK ÜNİVERSİTESİ": "Kocaeli",
    "PAMUKKALE ÜNİVERSİTESİ": "Denizli",
    "İNÖNÜ ÜNİVERSİTESİ": "Malatya",
    "DİCLE ÜNİVERSİTESİ": "Diyarbakır",
    "HARRAN ÜNİVERSİTESİ": "Şanlıurfa",
    "SÜLEYMAN DEMİREL ÜNİVERSİTESİ": "Isparta",
    "MEHMET AKİF ERSOY ÜNİVERSİTESİ": "Burdur",
    "MERSİN ÜNİVERSİTESİ": "Mersin",
    "MUĞLA SITKI KOÇMAN ÜNİVERSİTESİ": "Muğla",
    "BALIKESİR ÜNİVERSİTESİ": "Balıkesir",
    "BANDIRMA ONYEDİ EYLÜL ÜNİVERSİTESİ": "Balıkesir"
}

def tr_upper(s):
    if not s:
        return ""
    # Türkçe büyük harf dönüşümü
    s = s.replace('ı', 'I').replace('i', 'İ')
    return s.upper()

def tr_lower(s):
    if not s:
        return ""
    s = s.replace('I', 'ı').replace('İ', 'i')
    return s.lower()

def clean_uni_name(name):
    # Parantez içindeki ifadeleri ve gereksiz boşlukları temizler
    name = re.split(r'\s*\(', name)[0].strip()
    return name

def main():
    if not os.path.exists(LOG_DIR):
        os.makedirs(LOG_DIR)

    print("=" * 60)
    print("  Üniversite ve Program Şehir Alanları Düzeltiliyor")
    print("=" * 60)

    if not os.path.exists(DB_PATH):
        print(f"[X] Veritabanı bulunamadı: {DB_PATH}")
        return

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # Tüm üniversiteleri çek
    cursor.execute("SELECT id, name, city FROM universities")
    unis = cursor.fetchall()

    total_unis = len(unis)
    found_count = 0
    missing_unis = []

    # Şehir listesini normalize edip haritala
    cities_upper = {tr_upper(c): c for c in CITIES}

    # Manuel map anahtarlarını normalize et
    manual_map_upper = {tr_upper(k): v for k, v in MANUAL_MAP.items()}

    print("\n  Üniversiteler analiz ediliyor...")

    for uni_id, name, city in unis:
        detected_city = None
        name_clean = clean_uni_name(name)
        name_upper = tr_upper(name_clean)

        # 1. Üniversite adının içinde tam olarak geçen bir şehir var mı kontrol et
        for cu, c_orig in cities_upper.items():
            # Kelime sınırlarına bakarak veya doğrudan arama yap (örn: 'ADANA ALPARSLAN...' içinde 'ADANA')
            # 'İSTANBUL' kelimesi 'İSTANBUL BİLGİ ÜNİVERSİTESİ' içinde geçer
            if cu in name_upper:
                detected_city = c_orig
                break

        # 2. Eğer şehir bulunamadıysa manuel eşleştirme sözlüğüne bak
        if not detected_city:
            for k_upper, map_city in manual_map_upper.items():
                if k_upper in name_upper:
                    detected_city = map_city
                    break

        # 3. Eğer Kıbrıs üniversitesi ise
        if not detected_city:
            if "KIBRIS" in name_upper or "LEFKE" in name_upper or "GİRNE" in name_upper:
                detected_city = "Kıbrıs"

        # Şehri kaydet
        if detected_city:
            cursor.execute(
                "UPDATE universities SET city = ? WHERE id = ?",
                (detected_city, uni_id)
            )
            found_count += 1
        else:
            missing_unis.append(name)

    # Değişiklikleri kaydet
    conn.commit()

    # Eksik olanları dosyaya yazdır
    with open(LOG_PATH, "w", encoding="utf-8") as f:
        for m in missing_unis:
            f.write(f"{m}\n")

    # programs tablosundaki şehirleri güncelle
    print("  Program şehirleri güncelleniyor...")
    cursor.execute("""
        UPDATE programs
        SET city = (
            SELECT city
            FROM universities
            WHERE universities.id = programs.university_id
        )
    """)
    conn.commit()

    # Raporlama için bilgileri çek
    cursor.execute("SELECT COUNT(*) FROM universities WHERE city IS NULL OR city = '' OR city = '-'")
    empty_uni_cities = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM programs WHERE city IS NOT NULL AND city != '' AND city != '-'")
    updated_programs = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM programs WHERE city IS NULL OR city = '' OR city = '-'")
    empty_program_cities = cursor.fetchone()[0]

    conn.close()

    print("=" * 60)
    print("  SONUÇ RAPORU")
    print("=" * 60)
    print(f"  Toplam üniversite sayısı               : {total_unis}")
    print(f"  Şehri bulunan/güncellenen üniversite   : {found_count}")
    print(f"  Şehri hâlâ boş kalan üniversite sayısı  : {empty_uni_cities}")
    print(f"  Şehri güncellenen program sayısı        : {updated_programs}")
    print(f"  Şehri hâlâ boş kalan program sayısı     : {empty_program_cities}")
    print(f"  Eksik log dosyası                      : {LOG_PATH}")
    print("=" * 60)

if __name__ == "__main__":
    main()
