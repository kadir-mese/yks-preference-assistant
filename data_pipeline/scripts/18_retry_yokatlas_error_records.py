import os
import sys
import time
import re
import sqlite3
import requests

# -- Konfigurasyon -------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
LOG_DIR = os.path.join(BASE_DIR, "logs")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")
ERROR_LOG_FILE = os.path.join(LOG_DIR, "yokatlas_score_overwrite_errors.log")

API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"
REQUEST_DELAY = 1.0  # Her istek arasi 1 saniye bekleme suresi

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

def clean_float(val):
    if val is None:
        return None
    try:
        s = str(val).strip()
        if s in ("", "None", "null", "nan", "NaN", "-", "--"):
            return None
        return float(s)
    except (ValueError, TypeError):
        return None

def clean_int(val):
    f = clean_float(val)
    if f is None:
        return None
    return int(f)

def extract_program_codes(log_path):
    """Log dosyasindaki program kodlarini cikarir."""
    if not os.path.exists(log_path):
        return []

    codes = set()
    # Ornek log satir: 2026-06-16 17:46:26,121 | TIMEOUT | Kod: 109451499
    # Veya: 2026-06-16 17:48:06,112 | BAGLANTI HATASI | Kod: 109850813 | Hata: ...
    pattern = re.compile(r"Kod:\s*(\d+)")

    with open(log_path, "r", encoding="utf-8") as f:
        for line in f:
            match = pattern.search(line)
            if match:
                codes.add(match.group(1))

    return sorted(list(codes))

def main():
    print("=" * 70)
    print("  YOK ATLAS API - HATA ALAN KAYITLARI YENIDEN DENE")
    print("=" * 70)

    # 1. Hata alan kodlari log dosyasindan oku
    if not os.path.exists(ERROR_LOG_FILE):
        print(f"  [X] Hata log dosyasi bulunamadi: {ERROR_LOG_FILE}")
        sys.exit(1)

    program_codes = extract_program_codes(ERROR_LOG_FILE)
    total_codes = len(program_codes)
    print(f"  [i] Toplam {total_codes} adet benzersiz hata alan program kodu bulundu.")

    if total_codes == 0:
        print("  [i] Yeniden denenecek program kodu yok.")
        return

    # 2. Veritabani baglantisi
    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] Veritabani bulunamadi: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # Sayaclar
    attempted_count = 0
    updated_count = 0
    still_failed_count = 0
    api_empty_count = 0

    print("=" * 70)
    print("  Yeniden deneme islemi baslatiliyor...")
    print("=" * 70)

    for i, code in enumerate(program_codes, 1):
        attempted_count += 1
        print(f"  [{i}/{total_codes}] Kod: {code} ... ", end="", flush=True)

        # DB'deki program_id ve bilgilerini al
        cursor.execute("""
            SELECT p.id
            FROM programs p
            WHERE p.program_code = ?
        """, (code,))
        row = cursor.fetchone()

        if not row:
            print("DB'de bulunamadi (atlandi)")
            continue

        program_id = row[0]

        # API istegi at
        try:
            time.sleep(REQUEST_DELAY)
            response = requests.post(
                API_URL,
                headers=get_headers(code),
                json=get_payload(code),
                timeout=20,
            )

            if response.status_code != 200:
                still_failed_count += 1
                print(f"HTTP Hata: {response.status_code}")
                continue

            data = response.json()
            if "content" not in data or len(data["content"]) == 0:
                # Bulunamadi
                still_failed_count += 1
                print("Bulunamadi (API bos dondu)")
                continue

            item = data["content"][0]
            api_min_puan = clean_float(item.get("minPuan"))
            api_basari_sirasi = clean_int(item.get("basariSirasi"))

            if api_min_puan is not None and api_basari_sirasi is not None:
                # Guncelle
                cursor.execute("""
                    UPDATE program_scores
                    SET base_score = ?,
                        success_rank = ?,
                        data_status = 'complete'
                    WHERE program_id = ?
                """, (api_min_puan, api_basari_sirasi, program_id))
                conn.commit()
                updated_count += 1
                print(f"[OK] guncellendi (Puan: {api_min_puan:.4f}, Sira: {api_basari_sirasi})")
            else:
                api_empty_count += 1
                print("API'de puan/sira bos")

        except Exception as e:
            still_failed_count += 1
            print(f"Hata: {str(e)}")

    conn.close()

    # -- Sonuc raporu ----------------------------------------------------------
    print()
    print("=" * 70)
    print("  YENIDEN DENEME ISLEM SONUC RAPORU")
    print("=" * 70)
    print(f"  Tekrar Denenen Kayit Sayisi      : {attempted_count}")
    print(f"  Basarili Guncellenen             : {updated_count}")
    print(f"  Hala Hata Veren / Bulunamayan    : {still_failed_count}")
    print(f"  API'de Veri Bos Olan             : {api_empty_count}")
    print("=" * 70)

if __name__ == "__main__":
    main()
