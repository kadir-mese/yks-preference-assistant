"""
16_test_single_yokatlas_compare.py
Tek bir program kodunu SQLite veritabanı ve YÖK Atlas API ile karşılaştırır.
Sadece karşılaştırma raporu yazdırır, güncelleme yapmaz.
"""

import os
import sys
import sqlite3
import requests

# ── Konfigürasyon ─────────────────────────────────────────────────────────────
PROGRAM_CODE = "103010276"

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"


def get_headers():
    return {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                      "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Content-Type": "application/json",
        "Referer": f"https://yokatlas.yok.gov.tr/lisans.php?y={PROGRAM_CODE}",
    }


def get_payload():
    return {
        "filters": {
            "kilavuzKodu": PROGRAM_CODE,
        },
        "page": 0,
        "size": 20,
        "sortBy": "basariSirasi",
        "direction": "ASC",
    }


def fmt(val, decimals=4):
    """Değeri okunabilir formata çevirir."""
    if val is None:
        return "NULL"
    if isinstance(val, float):
        return f"{val:.{decimals}f}"
    return str(val)


def main():
    print("=" * 70)
    print("  YOK ATLAS API vs SQLite - TEK PROGRAM KARSILASTIRMA")
    print(f"  Program Kodu: {PROGRAM_CODE}")
    print("=" * 70)

    # -- 1. SQLite'tan veri cek ------------------------------------------------
    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] Veritabani bulunamadi: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    cursor.execute("""
        SELECT
            p.id,
            p.program_code,
            p.program_name_raw,
            p.department_base_name,
            u.name AS university_name,
            COALESCE(p.city, u.city, '-') AS city,
            ps.quota,
            ps.base_score,
            ps.success_rank,
            ps.data_status,
            ps.year
        FROM programs p
        LEFT JOIN universities u ON p.university_id = u.id
        LEFT JOIN program_scores ps ON p.id = ps.program_id
        WHERE p.program_code = ?
    """, (PROGRAM_CODE,))

    row = cursor.fetchone()
    conn.close()

    print()
    print("-" * 70)
    print("  [DB] SQLite VERITABANI KAYDI")
    print("-" * 70)

    if not row:
        print(f"  [X] program_code = '{PROGRAM_CODE}' bulunamadi!")
        db_data = None
    else:
        db_data = dict(row)
        print(f"  program_id       : {db_data['id']}")
        print(f"  program_code     : {db_data['program_code']}")
        print(f"  university_name  : {db_data['university_name']}")
        print(f"  program_name_raw : {db_data['program_name_raw']}")
        print(f"  city             : {db_data['city']}")
        print(f"  year             : {db_data.get('year', 'N/A')}")
        print(f"  data_status      : {db_data['data_status']}")
        print(f"  quota            : {fmt(db_data['quota'])}")
        print(f"  base_score       : {fmt(db_data['base_score'])}")
        print(f"  success_rank     : {fmt(db_data['success_rank'], 0)}")

    # -- 2. YOK Atlas API'ye istek at ------------------------------------------
    print()
    print("-" * 70)
    print("  [API] YOK ATLAS API YANITI")
    print("-" * 70)

    try:
        response = requests.post(
            API_URL,
            headers=get_headers(),
            json=get_payload(),
            timeout=20,
        )

        if response.status_code != 200:
            print(f"  [X] HTTP Hata: {response.status_code}")
            print(f"  Yanit: {response.text[:300]}")
            return

        data = response.json()

        if "content" not in data or len(data["content"]) == 0:
            print("  [X] API content bos dondu!")
            return

        item = data["content"][0]

        api_kod = item.get("kilavuzKodu", "?")
        api_uni = item.get("universiteAdi", "?")
        api_birim = item.get("birimAdi", "?")
        api_kontenjan = item.get("kontenjan")
        api_min_puan = item.get("minPuan")
        api_basari_sirasi = item.get("basariSirasi")

        print(f"  kilavuzKodu      : {api_kod}")
        print(f"  universiteAdi    : {api_uni}")
        print(f"  birimAdi         : {api_birim}")
        print(f"  kontenjan        : {fmt(api_kontenjan)}")
        print(f"  minPuan          : {fmt(api_min_puan)}")
        print(f"  basariSirasi     : {fmt(api_basari_sirasi, 0)}")

        # Ek yil alanlarini da goster
        print()
        print("  --- Ek Yil Alanlari (API) ---")
        extra_fields = [
            ("minPuan",  "basariSirasi",  "gk1",  "2025 (?)"),
            ("minPuan2", "basariSirasi2", "gk2", "2024 (?)"),
            ("minPuan3", "basariSirasi3", "gk3", "2023 (?)"),
        ]
        for puan_key, sira_key, kont_key, label in extra_fields:
            p = item.get(puan_key)
            s = item.get(sira_key)
            k = item.get(kont_key)
            print(f"  {label:12s}  puan={fmt(p):>12s}  sira={fmt(s, 0):>10s}  kont={fmt(k, 0):>6s}  "
                  f"(alanlar: {puan_key}, {sira_key}, {kont_key})")

    except requests.exceptions.Timeout:
        print("  [X] Istek zaman asimina ugradi!")
        return
    except requests.exceptions.ConnectionError as e:
        print(f"  [X] Baglanti hatasi: {e}")
        return
    except Exception as e:
        print(f"  [X] Beklenmeyen hata: {e}")
        return

    # -- 3. Karsilastirma raporu ------------------------------------------------
    if db_data:
        print()
        print("-" * 70)
        print("  [RAPOR] KARSILASTIRMA")
        print("-" * 70)

        def safe_float(val):
            if val is None:
                return None
            try:
                s = str(val).strip()
                if s in ("", "None", "null", "nan", "NaN", "-", "--"):
                    return None
                return float(s)
            except (ValueError, TypeError):
                return None

        def compare_field(label, db_val, api_val, is_float=False, tolerance=0.01):
            db_f = safe_float(db_val)
            api_f = safe_float(api_val)

            db_str = fmt(db_val, 4 if is_float else 0)
            api_str = fmt(api_val, 4 if is_float else 0)

            if db_f is None and api_f is None:
                status = "[--] Her ikisi de NULL"
            elif db_f is None:
                status = "[!!] DB NULL, API'de var"
            elif api_f is None:
                status = "[!!] API NULL, DB'de var"
            elif is_float and abs(db_f - api_f) < tolerance:
                status = "[OK] ESLESME"
            elif not is_float and db_f == api_f:
                status = "[OK] ESLESME"
            else:
                diff = api_f - db_f if db_f and api_f else 0
                status = f"[XX] FARKLI (fark: {diff:+.4f})" if is_float else "[XX] FARKLI"

            print(f"  {label:25s}  DB: {db_str:>14s}  API: {api_str:>14s}  -> {status}")

        compare_field("Kontenjan (quota)", db_data["quota"], api_kontenjan)
        compare_field("Taban Puan (base_score)", db_data["base_score"], api_min_puan, is_float=True)
        compare_field("Basari Sirasi (rank)", db_data["success_rank"], api_basari_sirasi)

    print()
    print("=" * 70)
    print("  [OK] Karsilastirma tamamlandi. Guncelleme yapilmadi.")
    print("=" * 70)


if __name__ == "__main__":
    main()
