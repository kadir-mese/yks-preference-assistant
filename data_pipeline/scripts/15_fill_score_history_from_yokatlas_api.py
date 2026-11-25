"""
15_fill_score_history_from_yokatlas_api.py
YÖK Atlas API'sini kullanarak tüm programların son 3 yıllık
taban puan, başarı sırası ve kontenjan verilerini çeker.
Veriler program_score_history tablosuna yazılır.
"""

import os
import sys
import time
import logging
import sqlite3
import requests

# ── Konfigürasyon ─────────────────────────────────────────────────────────────
# İlk çalıştırma için 20 olarak ayarlandı. Tüm kayıtları işlemek için None yapın.
TEST_LIMIT = None

# Tek program testi. Dolu iken TEST_LIMIT es gecirilir ve sadece bu kod islenilir.
# Kapatmak icin None yapin.
TEST_SINGLE_CODE = None

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
LOG_DIR = os.path.join(BASE_DIR, "logs")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database_v2.sqlite")

API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"

# Her istek arası bekleme süresi (saniye)
REQUEST_DELAY = 0.5

# ── Loglama Kurulumu ──────────────────────────────────────────────────────────
os.makedirs(LOG_DIR, exist_ok=True)

# 1. Güncellenen kayıtlar logu
logger_updated = logging.getLogger("yokatlas_history_updated")
logger_updated.setLevel(logging.INFO)
fh_up = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_history_updated.log"), mode="w", encoding="utf-8")
fh_up.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_updated.addHandler(fh_up)

# 2. Veri bulunamayanlar logu
logger_not_found = logging.getLogger("yokatlas_history_not_found")
logger_not_found.setLevel(logging.INFO)
fh_nf = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_history_not_found.log"), mode="w", encoding="utf-8")
fh_nf.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_not_found.addHandler(fh_nf)

# 3. Hata logu
logger_errors = logging.getLogger("yokatlas_history_errors")
logger_errors.setLevel(logging.ERROR)
fh_err = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_history_errors.log"), mode="w", encoding="utf-8")
fh_err.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_errors.addHandler(fh_err)


# ── Yıl → API alan eşleştirmesi ──────────────────────────────────────────────
YEAR_FIELD_MAP = {
    2025: {
        "base_score": "minPuan",
        "success_rank": "basariSirasi",
        "quota": "genelKontenjan", # Güncel yıl kontenjanı
    },
    2024: {
        "base_score": "minPuan1",
        "success_rank": "basariSirasi1",
        "quota": "gk1",
    },
    2023: {
        "base_score": "minPuan2",
        "success_rank": "basariSirasi2",
        "quota": "gk2",
    },
    2022: {
        "base_score": "minPuan3",
        "success_rank": "basariSirasi3",
        "quota": "gk3",
    },
}


def get_headers(program_code):
    return {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                      "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Content-Type": "application/json",
        "Referer": f"https://yokatlas.yok.gov.tr/lisans.php?y={program_code}",
    }


def get_payload(program_code):
    return {
        "filters": {
            "kilavuzKodu": str(program_code),
        },
        "page": 0,
        "size": 20,
        "sortBy": "basariSirasi",
        "direction": "ASC",
    }


def clean_api_val(val):
    """API'den gelen değeri temizler ve float/int olarak döndürür."""
    if val is None:
        return None
    try:
        s = str(val).strip()
        if s in ("", "None", "null", "nan", "NaN", "-", "--"):
            return None
        return float(s)
    except (ValueError, TypeError):
        return None


def create_history_table(cursor):
    """program_score_history tablosunu oluşturur (yoksa)."""
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS program_score_history (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id  INTEGER NOT NULL,
            year        INTEGER NOT NULL,
            quota       INTEGER,
            base_score  REAL,
            success_rank INTEGER,
            source      TEXT DEFAULT 'YOK_ATLAS',
            created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(program_id, year)
        )
    """)


def main():
    print("=" * 60)
    print("  YÖK ATLAS API - 3 YILLIK PUAN GEÇMİŞİ DOLDURMA")
    print("=" * 60)

    # ── Veritabanı kontrolü ──────────────────────────────────────────────────
    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] SQLite veritabanı bulunamadı: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # ── Tablo oluştur ────────────────────────────────────────────────────────
    create_history_table(cursor)
    conn.commit()
    print("  [OK] program_score_history tablosu hazir.")

    # ESKİ KAYMIŞ VERİLERİ TEMİZLE
    cursor.execute("DELETE FROM program_score_history WHERE source = 'YOK_ATLAS'")
    conn.commit()
    print("  [OK] Eski hatalı YÖK Atlas geçmiş verileri temizlendi.")

    # ── TEK KOD TEST MODU ────────────────────────────────────────────────────
    if TEST_SINGLE_CODE is not None:
        program_code = str(TEST_SINGLE_CODE).strip()
        print(f"  [! TEK KOD TEST MODU AKTIF] Kod: {program_code}")
        print("=" * 60)

        cursor.execute(
            "SELECT id, program_code FROM programs WHERE program_code = ?",
            (program_code,),
        )
        row = cursor.fetchone()
        if not row:
            print(f"  [X] programs tablosunda program_code={program_code} bulunamadi!")
            conn.close()
            return

        program_id = row[0]
        print(f"  program_id = {program_id}")

        headers = get_headers(program_code)
        payload = get_payload(program_code)

        try:
            response = requests.post(API_URL, headers=headers, json=payload, timeout=20)
            if response.status_code != 200:
                print(f"  [X] HTTP Hata: {response.status_code} - {response.text[:200]}")
                conn.close()
                return

            data = response.json()
            if "content" not in data or len(data["content"]) == 0:
                print("  [!] API content bos dondu.")
                conn.close()
                return

            item = data["content"][0]

            uni_adi = item.get("universiteAdi", "?")
            birim_adi = item.get("birimAdi", "?")

            print(f"  Universite : {uni_adi}")
            print(f"  Program    : {birim_adi}")
            print("-" * 60)

            inserted = 0
            for year, fields in YEAR_FIELD_MAP.items():
                raw_score = clean_api_val(item.get(fields["base_score"]))
                raw_rank = clean_api_val(item.get(fields["success_rank"]))
                raw_quota = clean_api_val(item.get(fields["quota"]))

                base_score = raw_score
                success_rank = int(raw_rank) if raw_rank is not None else None
                quota = int(raw_quota) if raw_quota is not None else None

                if quota is not None or base_score is not None or success_rank is not None:
                    cursor.execute("""
                        INSERT OR REPLACE INTO program_score_history
                            (program_id, year, quota, base_score, success_rank, source)
                        VALUES (?, ?, ?, ?, ?, 'YOK_ATLAS')
                    """, (program_id, year, quota, base_score, success_rank))
                    inserted += 1
                    print(
                        f"  {year}: puan={base_score}  sira={success_rank}  "
                        f"kontenjan={quota}  -> YAZILDI"
                    )
                else:
                    print(f"  {year}: veri yok")

            conn.commit()
            print("-" * 60)
            print(f"  [OK] {inserted} yil icin kayit yazildi.")

        except Exception as e:
            print(f"  [X] Hata: {e}")
        finally:
            conn.close()
            print("=" * 60)
            return

    # ── STANDART MOD ─────────────────────────────────────────────────────────
    cursor.execute("SELECT id, program_code FROM programs WHERE program_code IS NOT NULL")
    all_programs = cursor.fetchall()
    total_programs = len(all_programs)
    print(f"  [i] Toplam program sayisi (program_code dolu): {total_programs}")

    if TEST_LIMIT is not None:
        programs_to_process = all_programs[:TEST_LIMIT]
        print(f"  [! TEST MODU AKTIF] Sadece ilk {TEST_LIMIT} program islenecek.")
    else:
        programs_to_process = all_programs
        print(f"  [TAM MOD] Tum {total_programs} program islenecek.")

    print("=" * 60)

    # ── Sayaçlar ─────────────────────────────────────────────────────────────
    processed_count = 0
    api_found_count = 0
    history_inserted_count = 0
    not_found_count = 0
    error_count = 0

    # ── Ana döngü ────────────────────────────────────────────────────────────
    for program_id, program_code in programs_to_process:
        processed_count += 1
        program_code = str(program_code).strip()

        # Sondaki .0 temizliği
        if program_code.endswith(".0"):
            program_code = program_code[:-2]

        print(f"  [{processed_count}/{len(programs_to_process)}] Kod: {program_code} sorgulanıyor...", end="", flush=True)

        headers = get_headers(program_code)
        payload = get_payload(program_code)

        try:
            time.sleep(REQUEST_DELAY)

            response = requests.post(API_URL, headers=headers, json=payload, timeout=20)

            if response.status_code != 200:
                error_count += 1
                print(f" HTTP {response.status_code}")
                logger_errors.error(
                    f"HTTP HATA | Kod: {program_code} | HTTP: {response.status_code} | "
                    f"Yanıt: {response.text[:200]}"
                )
                continue

            data = response.json()

            if "content" not in data or len(data["content"]) == 0:
                not_found_count += 1
                print(" content boş")
                logger_not_found.info(f"BULUNAMADI | Kod: {program_code} | API content boş döndü.")
                continue

            item = data["content"][0]
            uni_adi = item.get("universiteAdi", "?")
            birim_adi = item.get("birimAdi", "?")

            program_has_data = False

            # ── Her yıl için verileri çıkar ve kaydet ────────────────────────
            for year, fields in YEAR_FIELD_MAP.items():
                raw_score = clean_api_val(item.get(fields["base_score"]))
                raw_rank = clean_api_val(item.get(fields["success_rank"]))
                raw_quota = clean_api_val(item.get(fields["quota"]))

                base_score = raw_score
                success_rank = int(raw_rank) if raw_rank is not None else None
                quota = int(raw_quota) if raw_quota is not None else None

                # En az bir alan doluysa kaydet
                if quota is not None or base_score is not None or success_rank is not None:
                    cursor.execute("""
                        INSERT OR REPLACE INTO program_score_history
                            (program_id, year, quota, base_score, success_rank, source)
                        VALUES (?, ?, ?, ?, ?, 'YOK_ATLAS')
                    """, (program_id, year, quota, base_score, success_rank))

                    history_inserted_count += 1
                    program_has_data = True

                    logger_updated.info(
                        f"KAYIT | Kod: {program_code} | Yıl: {year} | "
                        f"Üni: {uni_adi} | Bölüm: {birim_adi} | "
                        f"Puan: {base_score} | Sıra: {success_rank} | Kont: {quota}"
                    )

            if program_has_data:
                api_found_count += 1
                conn.commit()
                print(f" [OK] veri bulundu")
            else:
                not_found_count += 1
                print(f" veri yok")
                logger_not_found.info(
                    f"YETERSİZ VERİ | Kod: {program_code} | "
                    f"Üni: {uni_adi} | Bölüm: {birim_adi} | "
                    f"Hiçbir yıl için veri bulunamadı."
                )

        except requests.exceptions.Timeout:
            error_count += 1
            print(" TIMEOUT")
            logger_errors.error(f"TIMEOUT | Kod: {program_code}")

        except requests.exceptions.ConnectionError as e:
            error_count += 1
            print(" BAĞLANTI HATASI")
            logger_errors.error(f"BAĞLANTI HATASI | Kod: {program_code} | Hata: {str(e)}")

        except Exception as e:
            error_count += 1
            print(f" HATA: {e}")
            logger_errors.error(f"SİSTEM HATASI | Kod: {program_code} | Hata: {str(e)}")

    conn.close()

    # ── Terminal Çıktısı ─────────────────────────────────────────────────────
    print()
    print("=" * 60)
    print("  İŞLEM SONUÇ RAPORU")
    print("=" * 60)
    print(f"  Toplam Program Sayısı            : {total_programs}")
    print(f"  İşlenen Program Sayısı           : {processed_count}")
    print(f"  API'den Veri Bulunan Program      : {api_found_count}")
    print(f"  Eklenen/Güncellenen History Kayıt : {history_inserted_count}")
    print(f"  Veri Bulunamayan Program          : {not_found_count}")
    print(f"  Hata Sayısı                       : {error_count}")
    print("=" * 60)
    print(f"  Log dosyaları:")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_history_updated.log')}")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_history_not_found.log')}")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_history_errors.log')}")
    print("=" * 60)


if __name__ == "__main__":
    main()
