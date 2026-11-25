"""
12_fill_missing_scores_from_yokatlas_api.py
YÖK Atlas API'sini kullanarak veritabanındaki eksik puan ve başarı sıralamalarını doldurur.
"""

import os
import sys
import time
import logging
import sqlite3
import pandas as pd
import requests

# ── Konfigürasyon ─────────────────────────────────────────────────────────────
# En üstte bulunan TEST_LIMIT değişkeni.
# İlk çalıştırma için 20 olarak ayarlandı. Tüm kayıtları işlemek için None yapın.
TEST_LIMIT = None

# Özel tek program testi için kod. (CSV'yi ve limiti es geçip doğrudan bu kodu günceller).
TEST_SINGLE_CODE = None  # Kapatmak için None yapın

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSV_DOSYASI = os.path.join(BASE_DIR, "processed", "missing_scores_priority.csv")
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
LOG_DIR = os.path.join(BASE_DIR, "logs")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"

# ── Loglama Kurulumu ──────────────────────────────────────────────────────────
os.makedirs(LOG_DIR, exist_ok=True)

# 1. Güncellenen kayıtlar logu
logger_updated = logging.getLogger("yokatlas_updated")
logger_updated.setLevel(logging.INFO)
fh_up = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_updated.log"), mode="w", encoding="utf-8")
fh_up.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_updated.addHandler(fh_up)

# 2. Veri bulunamayanlar logu
logger_not_found = logging.getLogger("yokatlas_not_found")
logger_not_found.setLevel(logging.INFO)
fh_nf = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_not_found.log"), mode="w", encoding="utf-8")
fh_nf.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_not_found.addHandler(fh_nf)

# 3. Hata logu
logger_errors = logging.getLogger("yokatlas_errors")
logger_errors.setLevel(logging.ERROR)
fh_err = logging.FileHandler(os.path.join(LOG_DIR, "yokatlas_errors.log"), mode="w", encoding="utf-8")
fh_err.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_errors.addHandler(fh_err)


def get_headers(program_code):
    return {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Content-Type": "application/json",
        "Referer": f"https://yokatlas.yok.gov.tr/lisans.php?y={program_code}"
    }


def get_payload(program_code):
    return {
        "filters": {
            "kilavuzKodu": str(program_code)
        },
        "page": 0,
        "size": 20,
        "sortBy": "basariSirasi",
        "direction": "ASC"
    }


def clean_api_val(val):
    if val is None:
        return None
    try:
        s = str(val).strip()
        if s in ["", "None", "null", "nan", "NaN", "-", "--"]:
            return None
        return float(s)
    except (ValueError, TypeError):
        return None


def main():
    print("=" * 60)
    print("  YÖK ATLAS API - EKSİK PUAN DOLDURMA SÜRECİ")
    print("=" * 60)

    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] SQLite veritabanı bulunamadı: {DB_DOSYASI}")
        sys.exit(1)

    # ── TEK KOD TEST MODU ───────────────────────────────────────────────────
    if TEST_SINGLE_CODE is not None:
        program_code = str(TEST_SINGLE_CODE).strip()
        print(f"  [⚠️ TEK KOD TEST MODU AKTİF] Kod: {program_code}")
        print("=" * 60)

        headers = get_headers(program_code)
        payload = get_payload(program_code)

        conn = sqlite3.connect(DB_DOSYASI)
        cursor = conn.cursor()

        try:
            response = requests.post(API_URL, headers=headers, json=payload, timeout=20)
            if response.status_code == 200:
                data = response.json()
                if "content" in data and len(data["content"]) > 0:
                    item = data["content"][0]
                    min_puan = clean_api_val(item.get("minPuan"))
                    basari_sirasi = clean_api_val(item.get("basariSirasi"))
                    uni_adi = item.get("universiteAdi", "Bilinmeyen Üni")
                    birim_adi = item.get("birimAdi", "Bilinmeyen Program")

                    print(f"  API Yanıtı:")
                    print(f"    Üniversite   : {uni_adi}")
                    print(f"    Program      : {birim_adi}")
                    print(f"    Puan         : {min_puan}")
                    print(f"    Başarı Sırası: {basari_sirasi}")

                    cursor.execute("SELECT id FROM programs WHERE program_code = ?", (program_code,))
                    p_row = cursor.fetchone()

                    if p_row:
                        program_id = p_row[0]
                        # Doğrudan güncelle (istek üzerine)
                        cursor.execute("""
                            UPDATE program_scores
                            SET base_score = ?,
                                success_rank = ?
                            WHERE program_id = ?
                        """, (min_puan, int(basari_sirasi) if basari_sirasi else None, program_id))

                        conn.commit()
                        print(f"\n  [✓] SQLite Güncellendi! (ID: {program_id}, Puan: {min_puan}, Sıra: {basari_sirasi})")
                    else:
                        print(f"\n  [X] Hata: Veritabanında programs tablosunda program_code={program_code} bulunamadı!")
                else:
                    print("\n  [!] Hata: API content boş döndü.")
            else:
                print(f"\n  [X] HTTP Hata: {response.status_code} - {response.text[:200]}")
        except Exception as e:
            print(f"\n  [X] Sistem Hatası: {e}")
        finally:
            conn.close()
            print("=" * 60)
            return

    # ── STANDART CSV MODU ───────────────────────────────────────────────────
    if TEST_LIMIT is not None:
        print(f"[⚠️ TEST MODU AKTİF] Sadece ilk {TEST_LIMIT} kayıt işlenecek.")
    else:
        print("[TAM MOD] Tüm kayıtlar işlenecek.")
    print("=" * 60)

    # Dosya kontrolleri
    if not os.path.exists(CSV_DOSYASI):
        print(f"  [X] CSV dosyası bulunamadı: {CSV_DOSYASI}")
        sys.exit(1)

    # CSV Oku
    df = pd.read_csv(CSV_DOSYASI)
    total_csv_records = len(df)
    print(f"CSV'deki toplam kayıt sayısı: {total_csv_records}")

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    success_api_count = 0
    updated_db_count = 0
    not_found_count = 0
    error_count = 0
    processed_count = 0

    # İşleme listesi oluştur
    records_to_process = df.to_dict(orient="records")
    if TEST_LIMIT is not None:
        records_to_process = records_to_process[:TEST_LIMIT]

    for record in records_to_process:
        processed_count += 1
        program_code = str(record["program_code"]).strip()

        # Sondaki .0 temizliğini garantiye alalım (eğer CSV'de varsa)
        if program_code.endswith(".0"):
            program_code = program_code[:-2]

        print(f"[{processed_count}/{len(records_to_process)}] Kod: {program_code} sorgulanıyor...")

        # Önce bu programın veritabanında zaten dolu olup olmadığını kontrol et (sadece NULL olanları güncellemek için)
        cursor.execute("""
            SELECT ps.base_score, ps.success_rank
            FROM program_scores ps
            JOIN programs p ON ps.program_id = p.id
            WHERE p.program_code = ?
        """, (program_code,))
        db_row = cursor.fetchone()

        if db_row and db_row[0] is not None and db_row[1] is not None:
            # Zaten dolu, atla
            continue

        # API İsteği
        headers = get_headers(program_code)
        payload = get_payload(program_code)

        try:
            # 0.5 sn bekleme
            time.sleep(0.5)

            response = requests.post(API_URL, headers=headers, json=payload, timeout=20)

            if response.status_code == 200:
                data = response.json()
                if "content" in data and len(data["content"]) > 0:
                    item = data["content"][0]
                    min_puan = clean_api_val(item.get("minPuan"))
                    basari_sirasi = clean_api_val(item.get("basariSirasi"))
                    uni_adi = item.get("universiteAdi", "Bilinmeyen Üni")
                    birim_adi = item.get("birimAdi", "Bilinmeyen Program")

                    if min_puan is not None or basari_sirasi is not None:
                        success_api_count += 1

                        # SQLite Güncellemesi
                        # programs ve program_scores ilişkisinden id bul
                        cursor.execute("SELECT id FROM programs WHERE program_code = ?", (program_code,))
                        p_row = cursor.fetchone()

                        if p_row:
                            program_id = p_row[0]

                            # Update program_scores
                            # Sadece base_score veya success_rank NULL ise güncelle
                            cursor.execute("""
                                UPDATE program_scores
                                SET base_score = COALESCE(base_score, ?),
                                    success_rank = COALESCE(success_rank, ?)
                                WHERE program_id = ? AND (base_score IS NULL OR success_rank IS NULL)
                            """, (min_puan, int(basari_sirasi) if basari_sirasi else None, program_id))

                            if cursor.rowcount > 0:
                                updated_db_count += 1
                                conn.commit()
                                logger_updated.info(
                                    f"GÜNCELLENDİ | Kod: {program_code} | Üni: {uni_adi} | Bölüm: {birim_adi} | "
                                    f"Puan: {min_puan} | Sıra: {basari_sirasi}"
                                )
                            else:
                                logger_updated.info(
                                    f"ATLANDI (Zaten Dolu veya Kayıt Yok) | Kod: {program_code} | Puan: {min_puan} | Sıra: {basari_sirasi}"
                                )
                        else:
                            error_count += 1
                            logger_errors.error(f"HATA | Veritabanında programs tablosunda program_code={program_code} bulunamadı!")
                    else:
                        not_found_count += 1
                        logger_not_found.info(f"YETERSİZ VERİ | Kod: {program_code} | API'den minPuan veya basariSirasi gelmedi.")
                else:
                    not_found_count += 1
                    logger_not_found.info(f"BULUNAMADI | Kod: {program_code} | API content boş döndü.")
            else:
                error_count += 1
                logger_errors.error(f"HTTP HATA | Kod: {program_code} | HTTP: {response.status_code} | Yanıt: {response.text[:200]}")

        except Exception as e:
            error_count += 1
            logger_errors.error(f"SİSTEM HATASI | Kod: {program_code} | Hata: {str(e)}")

    conn.close()

    # Terminal Çıktısı
    print("\n" + "=" * 60)
    print("  İŞLEM SONUÇ RAPORU")
    print("=" * 60)
    print(f"  CSV'deki Toplam Kayıt         : {total_csv_records}")
    print(f"  API'den Veri Bulunan Kayıt    : {success_api_count}")
    print(f"  SQLite'ta Güncellenen Kayıt   : {updated_db_count}")
    print(f"  Veri Bulunamayan Kayıt        : {not_found_count}")
    print(f"  Hata Sayısı                   : {error_count}")
    print("=" * 60)
    print(f"  Log dosyaları 'logs/' klasörüne kaydedildi.")
    print("=" * 60)


if __name__ == "__main__":
    main()
