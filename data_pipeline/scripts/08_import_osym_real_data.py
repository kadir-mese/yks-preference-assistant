"""
08_import_osym_real_data.py
ÖSYM kontenjan Excel dosyalarını okuyup SQLite veritabanına aktarır.

Kaynak dosyalar:
  raw/osym/tablo3_kontenjan_2025.xlsx  (Ön Lisans)
  raw/osym/tablo4_kontenjan_2025.xlsx  (Lisans)

Hedef tablolar: universities, programs, program_scores
"""

import os
import re
import sys
import math
import logging
import sqlite3

import pandas as pd

# ── Yollar ────────────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_OSYM_DIR = os.path.join(BASE_DIR, "raw", "osym")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
LOG_DIR = os.path.join(BASE_DIR, "logs")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

DOSYALAR = [
    {
        "dosya": os.path.join(RAW_OSYM_DIR, "tablo3_kontenjan_2025.xlsx"),
        "program_level": "Ön Lisans",
        "col_success_rank": 10,
        "col_base_score": 11,
    },
    {
        "dosya": os.path.join(RAW_OSYM_DIR, "tablo4_kontenjan_2025.xlsx"),
        "program_level": "Lisans",
        "col_success_rank": 11,
        "col_base_score": 12,
    },
]

# Sabit sütun indeksleri (her iki tablo için ortak)
COL_PROGRAM_CODE = 0
COL_PROGRAM_NAME = 1
COL_SURE = 2
COL_PUAN_TURU = 3
COL_KONTENJAN = 4


# ── Loglama ───────────────────────────────────────────────────────────────────
def setup_logging():
    os.makedirs(LOG_DIR, exist_ok=True)
    log_file = os.path.join(LOG_DIR, "osym_import_errors.log")

    logger = logging.getLogger("osym_import")
    logger.setLevel(logging.DEBUG)

    # Dosya handler
    fh = logging.FileHandler(log_file, mode="w", encoding="utf-8")
    fh.setLevel(logging.WARNING)
    fh.setFormatter(logging.Formatter("%(levelname)s | %(message)s"))
    logger.addHandler(fh)

    return logger


# ── Yardımcı Fonksiyonlar ─────────────────────────────────────────────────────
def is_nan(val):
    """NaN kontrolü — hem float NaN hem boş string."""
    if val is None:
        return True
    if isinstance(val, float) and math.isnan(val):
        return True
    if isinstance(val, str) and val.strip() == "":
        return True
    return False


def clean_text(val):
    """Hücre değerini temiz string'e çevir."""
    if is_nan(val):
        return ""
    return str(val).strip()


def safe_int(val):
    """Güvenli int dönüşümü. Başarısızsa None döner."""
    if is_nan(val):
        return None
    try:
        s = str(val).replace(".", "").replace(",", "").replace("--", "").strip()
        if s == "" or s == "--":
            return None
        return int(float(s))
    except (ValueError, TypeError):
        return None


def safe_float(val):
    """Güvenli float dönüşümü. Başarısızsa None döner."""
    if is_nan(val):
        return None
    try:
        s = str(val).replace(",", ".").replace("--", "").strip()
        if s == "" or s == "--":
            return None
        return float(s)
    except (ValueError, TypeError):
        return None


def clean_program_code(value):
    """Program kodunu TEXT olarak temizle. Sondaki .0 varsa kaldır."""
    if value is None:
        return None
    text = str(value).strip()
    if text in ["", "nan", "NaN", "--", "----", "..."]:
        return None
    if text.endswith(".0"):
        text = text[:-2]
    return text


def clean_int_value(value):
    """Güvenli int dönüşümü. Noktayı silmeden int(float(value)) mantığı kullanır."""
    if value is None:
        return None
    text = str(value).strip()
    if text in ["", "--", "----", "...", "nan", "NaN", "None"]:
        return None
    try:
        return int(float(text))
    except ValueError:
        return None


def clean_float_value(value):
    """Güvenli float dönüşümü. Virgülü noktaya çevirir."""
    if value is None:
        return None
    text = str(value).strip()
    if text in ["", "--", "----", "...", "nan", "NaN", "None"]:
        return None
    try:
        return float(text)
    except ValueError:
        return None


# Manuel üniversite-şehir eşlemeleri
UNIVERSITY_CITY_MAP = {
    "SAKARYA ÜNİVERSİTESİ": "Sakarya",
    "KOCAELİ ÜNİVERSİTESİ": "Kocaeli",
    "ERCİYES ÜNİVERSİTESİ": "Kayseri",
    "ANADOLU ÜNİVERSİTESİ": "Eskişehir",
    "İSTANBUL TEKNİK ÜNİVERSİTESİ": "İstanbul",
    "BOĞAZİÇİ ÜNİVERSİTESİ": "İstanbul",
    "MARMARA ÜNİVERSİTESİ": "İstanbul",
    "İSTANBUL ÜNİVERSİTESİ": "İstanbul",
    "ORTA DOĞU TEKNİK ÜNİVERSİTESİ": "Ankara",
    "ANKARA ÜNİVERSİTESİ": "Ankara",
    "HACETTEPE ÜNİVERSİTESİ": "Ankara",
    "GAZİ ÜNİVERSİTESİ": "Ankara",
    "EGE ÜNİVERSİTESİ": "İzmir",
    "DOKUZ EYLÜL ÜNİVERSİTESİ": "İzmir",
    "İZMİR YÜKSEK TEKNOLOJİ ENSTİTÜSÜ": "İzmir",
    "BURSA ULUDAĞ ÜNİVERSİTESİ": "Bursa",
    "ÇUKUROVA ÜNİVERSİTESİ": "Adana",
    "AKDENİZ ÜNİVERSİTESİ": "Antalya",
    "SELÇUK ÜNİVERSİTESİ": "Konya",
    "NECMETTİN ERBAKAN ÜNİVERSİTESİ": "Konya",
    "ATATÜRK ÜNİVERSİTESİ": "Erzurum",
    "FIRAT ÜNİVERSİTESİ": "Elazığ",
    "KARADENİZ TEKNİK ÜNİVERSİTESİ": "Trabzon",
    "ONDOKUZ MAYIS ÜNİVERSİTESİ": "Samsun",
    "ESKİŞEHİR TEKNİK ÜNİVERSİTESİ": "Eskişehir",
    "GEBZE TEKNİK ÜNİVERSİTESİ": "Kocaeli",
    "AKDENİZ KARPAZ ÜNİVERSİTESİ": "Kıbrıs",
    "GİRNE AMERİKAN ÜNİVERSİTESİ": "Girne",
    "GİRNE ÜNİVERSİTESİ": "Girne",
    "KIBRIS AMERİKAN ÜNİVERSİTESİ": "Lefkoşa",
    "KIBRIS SAĞLIK VE TOPLUM BİLİMLERİ ÜNİVERSİTESİ": "Güzelyurt",
    "LEFKE AVRUPA ÜNİVERSİTESİ": "Lefke",
    "ULUSLARARASI FİNAL ÜNİVERSİTESİ": "Girne",
    "ULUSLARARASI KIBRIS ÜNİVERSİTESİ": "Lefkoşa",
    "YAKIN DOĞU ÜNİVERSİTESİ": "Lefkoşa",
    "ADA KENT ÜNİVERSİTESİ": "Gazimağusa",
    "ARKIN YARATICI SANATLAR VE TASARIM ÜNİVERSİTESİ": "Girne",
    "BAHÇEŞEHİR KIBRIS ÜNİVERSİTESİ": "Lefkoşa",
    "KIBRIS BATI ÜNİVERSİTESİ": "Gazimağusa",
    "RAUF DENKTAŞ ÜNİVERSİTESİ": "Lefkoşa",
    "İÇİŞLERİ BAKANLIĞI VE MİLLİ SAVUNMA BAKANLIĞI ADINA SAĞLIK BİLİMLERİ ÜNİVERSİTESİNDE EĞİTİM ALACAKLAR": "Ankara"
}


# ── Üniversite Adı Ayrıştırma ────────────────────────────────────────────────
def parse_university_line(raw_text):
    """
    Üniversite satırından ad, şehir ve tür bilgisini çıkarır.

    Örnekler:
      "ABDULLAH GÜL ÜNİVERSİTESİ (KAYSERİ) (Devlet Üniversitesi)"
      "İSTANBUL BİLGİ ÜNİVERSİTESİ (İSTANBUL) (Vakıf Üniversitesi)"
    """
    text = raw_text.strip()

    # Üniversite türü
    uni_type = "Devlet"
    if "(Vakıf Üniversitesi)" in text or "(Vak" in text or "Vakıf" in text:
        uni_type = "Vakıf"
    elif "Kıbrıs" in text or "KKTC" in text or "Yabancı" in text:
        uni_type = "Kıbrıs/Yabancı"

    # Parantez içindeki değerleri çıkar
    parens = re.findall(r"\(([^)]+)\)", text)

    city = ""
    for p in parens:
        p_stripped = p.strip()
        # Tür bilgisi değilse şehir kabul et
        if "niversitesi" not in p_stripped.lower() and "kktc" not in p_stripped.lower() and "yabancı" not in p_stripped.lower() and "vakıf" not in p_stripped.lower():
            city = p_stripped.strip().title()
            break

    # Üniversite adı: ilk paranteze kadar olan kısım
    uni_name = re.split(r"\s*\(", text)[0].strip()

    # Türkçe büyük harfe çevirme fonksiyonu
    def tr_upper(s):
        s = s.replace('ı', 'I').replace('i', 'İ')
        return s.upper()

    uni_name_upper = tr_upper(uni_name)

    # 3. Eğer şehir bulunamadıysa manuel eşleşmeye bak
    if not city or city == "-":
        for map_key, map_city in UNIVERSITY_CITY_MAP.items():
            if tr_upper(map_key) in uni_name_upper:
                city = map_city
                break

    # 4. Eğer hala şehir bulunamadıysa, üniversite adının içinde geçen bilinen büyük şehirleri/il isimlerini ara (Akıllı şehir tespiti)
    if not city or city == "-":
        # Türkiye'nin tüm illeri listesi
        turkey_cities = [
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
        for c_item in turkey_cities:
            # Karşılaştırma için Türkçe karakter normalizasyonu
            c_upper = tr_upper(c_item)
            # Kelime bazlı veya doğrudan üniversite adı içinde geçiyor mu
            if c_upper in uni_name_upper:
                city = c_item
                break

    if not city:
        city = "-"

    return uni_name, city, uni_type


# ── Program Adı Ayrıştırma ───────────────────────────────────────────────────
def parse_program_name(raw_name):
    """
    Program adından dil, burs, öğretim türü çıkarır ve
    temiz department_base_name üretir.
    """
    name = raw_name.strip()

    # Dil
    language = "Türkçe"
    lang_patterns = [
        (r"\(İngilizce\)", "İngilizce"),
        (r"\(Almanca\)", "Almanca"),
        (r"\(Fransızca\)", "Fransızca"),
        (r"\(Arapça\)", "Arapça"),
        (r"\(Rusça\)", "Rusça"),
    ]
    for pattern, lang in lang_patterns:
        if re.search(pattern, name, re.IGNORECASE):
            language = lang
            name = re.sub(pattern, "", name, flags=re.IGNORECASE).strip()
            break

    # Burs türü
    scholarship_type = "Yok"
    scholarship_patterns = [
        (r"\(Burslu\)", "Burslu"),
        (r"\(%\s*100\s*Burslu\)", "%100 Burslu"),
        (r"\(%\s*75\s*İndirimli\)", "%75 İndirimli"),
        (r"\(%\s*50\s*İndirimli\)", "%50 İndirimli"),
        (r"\(%\s*25\s*İndirimli\)", "%25 İndirimli"),
        (r"\(Ücretli\)", "Ücretli"),
        (r"\(Ücretsiz\)", "Ücretsiz"),
    ]
    for pattern, stype in scholarship_patterns:
        if re.search(pattern, name, re.IGNORECASE):
            scholarship_type = stype
            name = re.sub(pattern, "", name, flags=re.IGNORECASE).strip()
            break

    # Öğretim türü
    education_type = "Normal Öğretim"
    if re.search(r"\(İÖ\)", name) or "İkinci Öğretim" in name:
        education_type = "İkinci Öğretim"
        name = re.sub(r"\(İÖ\)", "", name).strip()
        name = name.replace("İkinci Öğretim", "").strip()
    elif "(KKTC Uyruklu)" in name:
        education_type = "KKTC Uyruklu"
        name = name.replace("(KKTC Uyruklu)", "").strip()
    elif "(Uzaktan Öğretim)" in name:
        education_type = "Uzaktan Öğretim"
        name = name.replace("(Uzaktan Öğretim)", "").strip()

    # "(M.T.O.K.)" ve benzeri etiketleri temizle
    name = re.sub(r"\(M\.?T\.?O\.?K\.?\)", "", name).strip()
    name = re.sub(r"\(SUNY\)", "", name).strip()

    # Fazla boşlukları temizle
    department_base_name = re.sub(r"\s{2,}", " ", name).strip()

    return department_base_name, language, scholarship_type, education_type


def is_university_line(text):
    """Satırın üniversite satırı olup olmadığını kontrol eder."""
    upper = text.upper()
    return (
        "ÜNİVERSİTESİ" in upper
        or "UNIVERSITESI" in upper  # encoding farklılıkları
        or "YÜKSEK TEKNOLOJİ ENSTİTÜSÜ" in upper
        or "YUKSEK TEKNOLOJI ENSTITUSU" in upper
    )


# ── Tablo Oluşturma ──────────────────────────────────────────────────────────
CREATE_UNIVERSITIES = """
CREATE TABLE IF NOT EXISTS universities (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    type TEXT NOT NULL
);
"""

CREATE_PROGRAMS = """
CREATE TABLE IF NOT EXISTS programs (
    id                   INTEGER PRIMARY KEY AUTOINCREMENT,
    program_code         TEXT,
    university_id        INTEGER NOT NULL,
    faculty_name         TEXT,
    program_name_raw     TEXT NOT NULL,
    department_base_name TEXT NOT NULL,
    score_type           TEXT NOT NULL,
    education_type       TEXT DEFAULT 'Normal Öğretim',
    language             TEXT DEFAULT 'Türkçe',
    scholarship_type     TEXT DEFAULT 'Yok',
    program_level        TEXT DEFAULT 'Lisans',
    city                 TEXT,
    FOREIGN KEY (university_id) REFERENCES universities(id)
);
"""

CREATE_PROGRAM_SCORES = """
CREATE TABLE IF NOT EXISTS program_scores (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id   INTEGER NOT NULL,
    year         INTEGER NOT NULL,
    quota        INTEGER,
    base_score   REAL,
    success_rank INTEGER,
    FOREIGN KEY (program_id) REFERENCES programs(id)
);
"""


# ── Ana İşlem Fonksiyonları ───────────────────────────────────────────────────
def prepare_database(conn, cursor):
    """Tabloları sil/yeniden oluştur (favorites, preference_list, city_profiles korunur)."""
    # Eski tabloları sil (varsa)
    cursor.execute("DROP TABLE IF EXISTS program_scores;")
    cursor.execute("DROP TABLE IF EXISTS programs;")
    cursor.execute("DROP TABLE IF EXISTS universities;")
    conn.commit()

    # Yeni şema ile tabloları oluştur
    cursor.execute(CREATE_UNIVERSITIES)
    cursor.execute(CREATE_PROGRAMS)
    cursor.execute(CREATE_PROGRAM_SCORES)

    # İndeksler
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_programs_university_id ON programs(university_id);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_programs_score_type ON programs(score_type);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_programs_city ON programs(city);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_programs_program_code ON programs(program_code);")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_program_scores_program_id ON program_scores(program_id);")
    conn.commit()

    print("  [OK] Tablolar yeniden oluşturuldu (universities, programs, program_scores)")


def process_excel_file(cursor, file_info, logger, uni_cache):
    """
    Tek bir Excel dosyasını işler.
    uni_cache: {normalized_name: university_id}  — üniversite tekrarını önlemek için.
    """
    dosya = file_info["dosya"]
    program_level = file_info["program_level"]
    col_rank = file_info["col_success_rank"]
    col_score = file_info["col_base_score"]

    if not os.path.exists(dosya):
        print(f"  [X] Dosya bulunamadı: {dosya}")
        logger.error(f"Dosya bulunamadı: {dosya}")
        return 0, 0, 0, 0, 0

    print(f"\n  Dosya okunuyor: {os.path.basename(dosya)} ({program_level})")

    # header=None ile oku; ilk 3 satırı atla
    df = pd.read_excel(dosya, header=None, skiprows=3)
    total_rows = len(df)
    print(f"  Toplam satır: {total_rows}")

    current_university = None
    current_university_id = None
    current_city = ""
    current_uni_type = ""
    current_faculty = ""

    uni_count = 0
    prog_count = 0
    score_count = 0
    empty_rank_count = 0
    empty_score_count = 0

    for idx in range(total_rows):
        row = df.iloc[idx]

        program_code = clean_program_code(row.iloc[COL_PROGRAM_CODE])
        program_name = clean_text(row.iloc[COL_PROGRAM_NAME])

        # Tamamen boş satır — atla
        if not program_code and not program_name:
            continue

        # ── Program Kodu DOLU → Program satırı ────────────────────────────
        if program_code:
            # Üniversite henüz belirlenmemişse hata
            if current_university_id is None:
                logger.warning(
                    f"[{os.path.basename(dosya)}] Satır {idx+4}: "
                    f"Program bulundu ama üniversite belirlenmemiş. "
                    f"Kod={program_code}, Ad={program_name}"
                )
                continue

            # Program bilgilerini ayrıştır
            puan_turu = clean_text(row.iloc[COL_PUAN_TURU])
            kontenjan = clean_int_value(row.iloc[COL_KONTENJAN])
            basari_sirasi = clean_int_value(row.iloc[col_rank])
            taban_puan = clean_float_value(row.iloc[col_score])

            if not puan_turu:
                logger.warning(
                    f"[{os.path.basename(dosya)}] Satır {idx+4}: "
                    f"Puan türü boş. Kod={program_code}, Ad={program_name}"
                )
                continue

            # Program adını ayrıştır
            dept_base, language, scholarship, edu_type = parse_program_name(program_name)

            # programs tablosuna ekle
            cursor.execute(
                """INSERT INTO programs
                   (program_code, university_id, faculty_name,
                    program_name_raw, department_base_name, score_type,
                    education_type, language, scholarship_type,
                    program_level, city)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    program_code,
                    current_university_id,
                    current_faculty,
                    program_name,
                    dept_base,
                    puan_turu,
                    edu_type,
                    language,
                    scholarship,
                    program_level,
                    current_city,
                ),
            )
            program_id = cursor.lastrowid
            prog_count += 1

            # program_scores tablosuna ekle
            cursor.execute(
                """INSERT INTO program_scores
                   (program_id, year, quota, base_score, success_rank)
                   VALUES (?, ?, ?, ?, ?)""",
                (program_id, 2025, kontenjan, taban_puan, basari_sirasi),
            )
            score_count += 1

            if basari_sirasi is None:
                empty_rank_count += 1
            if taban_puan is None:
                empty_score_count += 1

        # ── Program Kodu BOŞ, Program Adı DOLU → Üniversite veya Fakülte ─
        else:
            if is_university_line(program_name):
                uni_name, city, uni_type = parse_university_line(program_name)

                current_city = city
                current_uni_type = uni_type
                current_faculty = ""  # Yeni üniversite başladığında fakülte sıfırla

                # Cache kontrolü — aynı üniversiteyi tekrar ekleme
                cache_key = uni_name.upper()
                if cache_key in uni_cache:
                    current_university_id = uni_cache[cache_key]
                    current_university = uni_name
                else:
                    cursor.execute(
                        "INSERT INTO universities (name, city, type) VALUES (?, ?, ?)",
                        (uni_name, city, uni_type),
                    )
                    current_university_id = cursor.lastrowid
                    current_university = uni_name
                    uni_cache[cache_key] = current_university_id
                    uni_count += 1
            else:
                # Fakülte / Yüksekokul / Enstitü satırı
                current_faculty = program_name

    return uni_count, prog_count, score_count, empty_rank_count, empty_score_count


def main():
    print("=" * 60)
    print("  ÖSYM Gerçek Veri Aktarımı (2025)")
    print("=" * 60)

    logger = setup_logging()

    if not os.path.exists(DB_DOSYASI):
        print(f"\n  [X] Veritabanı bulunamadı: {DB_DOSYASI}")
        print("      Önce 03_create_tables.py çalıştırın.")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()
    cursor.execute("PRAGMA foreign_keys = ON;")

    # Tabloları hazırla
    prepare_database(conn, cursor)

    # Tüm dosyaları işle
    total_uni = 0
    total_prog = 0
    total_score = 0
    total_empty_rank = 0
    total_empty_score = 0

    uni_cache = {}  # Dosyalar arası üniversite paylaşımı

    for file_info in DOSYALAR:
        uni_c, prog_c, score_c, erank, escore = process_excel_file(
            cursor, file_info, logger, uni_cache
        )
        total_uni += uni_c
        total_prog += prog_c
        total_score += score_c
        total_empty_rank += erank
        total_empty_score += escore

        # Her dosyadan sonra kaydet
        conn.commit()

    conn.commit()

    # ── DOĞRULAMA KONTROL SORGULARI ──────────────────────────────────────
    print("\n" + "=" * 60)
    print("  DOĞRULAMA KONTROLLERİ")
    print("=" * 60)
    cursor = conn.cursor()

    # 1. ".0" ile biten program_code sayısı
    cursor.execute("SELECT COUNT(*) FROM programs WHERE program_code LIKE '%.0'")
    dot_zero_count = cursor.fetchone()[0]
    status = "✅ BAŞARILI" if dot_zero_count == 0 else "❌ HATA"
    print(f"\n  {status} — '.0' ile biten program_code: {dot_zero_count}")

    # 2. quota >= 1000 olan kayıt sayısı
    cursor.execute("SELECT COUNT(*) FROM program_scores WHERE quota >= 1000")
    high_quota = cursor.fetchone()[0]
    print(f"  ℹ️  quota >= 1000 olan kayıt sayısı: {high_quota}")

    # 3. Muş Alparslan Üniversitesi Yazılım Mühendisliği quota
    print(f"\n  {'─' * 56}")
    print("  Muş Alparslan Üniversitesi - Yazılım Mühendisliği:")
    cursor.execute("""
        SELECT p.program_code, p.program_name_raw, ps.quota,
               ps.base_score, ps.success_rank
        FROM programs p
        JOIN program_scores ps ON ps.program_id = p.id
        JOIN universities u ON u.id = p.university_id
        WHERE u.name LIKE '%MUŞ ALPARSLAN%'
          AND p.department_base_name LIKE '%Yazılım%'
    """)
    rows = cursor.fetchall()
    if rows:
        for r in rows:
            print(f"    Kod: {r[0]}  |  {r[1]}")
            print(f"    Kontenjan: {r[2]}  |  Puan: {r[3]}  |  Sıra: {r[4]}")
    else:
        print("    [!] Kayıt bulunamadı.")

    # 4. Bilkent Bilgisayar Mühendisliği quota
    print(f"\n  {'─' * 56}")
    print("  İhsan Doğramacı Bilkent Üniversitesi - Bilgisayar Müh.:")
    cursor.execute("""
        SELECT p.program_code, p.program_name_raw, ps.quota,
               ps.base_score, ps.success_rank
        FROM programs p
        JOIN program_scores ps ON ps.program_id = p.id
        JOIN universities u ON u.id = p.university_id
        WHERE u.name LIKE '%BİLKENT%'
          AND p.department_base_name LIKE '%Bilgisayar Mühendisliği%'
    """)
    rows = cursor.fetchall()
    if rows:
        for r in rows:
            print(f"    Kod: {r[0]}  |  {r[1]}")
            print(f"    Kontenjan: {r[2]}  |  Puan: {r[3]}  |  Sıra: {r[4]}")
    else:
        print("    [!] Kayıt bulunamadı.")

    print(f"\n{'=' * 60}")

    conn.close()

    # Sonuç raporu
    print("\n" + "=" * 60)
    print("  SONUÇ RAPORU")
    print("=" * 60)
    print(f"  Eklenen üniversite sayısı      : {total_uni}")
    print(f"  Eklenen program sayısı         : {total_prog}")
    print(f"  Eklenen program_scores sayısı  : {total_score}")
    print(f"  Başarı sırası boş olan kayıt   : {total_empty_rank}")
    print(f"  Taban puanı boş olan kayıt     : {total_empty_score}")
    print(f"\n  Hata/uyarı logu: {os.path.join(LOG_DIR, 'osym_import_errors.log')}")
    print(f"  Veritabanı     : {DB_DOSYASI}")
    print("=" * 60)


if __name__ == "__main__":
    main()
