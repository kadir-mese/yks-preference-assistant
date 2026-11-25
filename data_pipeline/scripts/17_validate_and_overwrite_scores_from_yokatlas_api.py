"""
17_validate_and_overwrite_scores_from_yokatlas_api.py
YOK Atlas API'yi ana kaynak olarak kullanarak program_scores tablosundaki
base_score ve success_rank degerlerini gunceller.

Ornek:
  103010276 - Dicle Uni. Cografya Ogretmenligi
  DB eski: base_score=372.48461, success_rank=77872
  API dogru: minPuan=328.06786, basariSirasi=115389

Kontenjan (quota) guncellenmez, sadece fark loglanir.
city_profiles, favorites, preference_list, program_score_history tablolarina dokunulmaz.
"""

import os
import sys
import time
import logging
import sqlite3
import requests

# -- Konfigurasyon -------------------------------------------------------------
ONLY_PROGRAM_CODE = None  # Tek program testi. Kapatmak icin None yapin.
TEST_LIMIT = None  # Ilk calistirmada 20. Tam calistirma icin None yapin.

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
LOG_DIR = os.path.join(BASE_DIR, "logs")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"

REQUEST_DELAY = 0.5  # Her istek arasi bekleme suresi (saniye)

# -- Loglama Kurulumu ----------------------------------------------------------
os.makedirs(LOG_DIR, exist_ok=True)

# 1. Guncellenen kayitlar
logger_updated = logging.getLogger("score_overwrite_updated")
logger_updated.setLevel(logging.INFO)
fh_up = logging.FileHandler(
    os.path.join(LOG_DIR, "yokatlas_score_overwrite_updated.log"),
    mode="w", encoding="utf-8",
)
fh_up.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_updated.addHandler(fh_up)

# 2. Kontenjan farki
logger_mismatch = logging.getLogger("score_overwrite_mismatch")
logger_mismatch.setLevel(logging.INFO)
fh_mm = logging.FileHandler(
    os.path.join(LOG_DIR, "yokatlas_score_overwrite_mismatch.log"),
    mode="w", encoding="utf-8",
)
fh_mm.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_mismatch.addHandler(fh_mm)

# 3. API'de veri bulunamayanlar
logger_not_found = logging.getLogger("score_overwrite_not_found")
logger_not_found.setLevel(logging.INFO)
fh_nf = logging.FileHandler(
    os.path.join(LOG_DIR, "yokatlas_score_overwrite_not_found.log"),
    mode="w", encoding="utf-8",
)
fh_nf.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_not_found.addHandler(fh_nf)

# 4. Hatalar
logger_errors = logging.getLogger("score_overwrite_errors")
logger_errors.setLevel(logging.ERROR)
fh_err = logging.FileHandler(
    os.path.join(LOG_DIR, "yokatlas_score_overwrite_errors.log"),
    mode="w", encoding="utf-8",
)
fh_err.setFormatter(logging.Formatter("%(asctime)s | %(message)s"))
logger_errors.addHandler(fh_err)


# -- Yardimci Fonksiyonlar -----------------------------------------------------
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
    """API degerini float'a cevirir. Gecersizse None dondurur."""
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
    """API degerini int'e cevirir. Gecersizse None dondurur."""
    f = clean_float(val)
    if f is None:
        return None
    return int(f)


def fmt(val, decimals=4):
    if val is None:
        return "NULL"
    if isinstance(val, float):
        return f"{val:.{decimals}f}"
    return str(val)


# -- Ana Fonksiyon -------------------------------------------------------------
def main():
    print("=" * 70)
    print("  YOK ATLAS API - PUAN/SIRA DOGRULAMA & OVERWRITE")
    print("=" * 70)

    # -- Veritabani baglantisi -------------------------------------------------
    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] Veritabani bulunamadi: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # -- TEK PROGRAM TEST MODU -------------------------------------------------
    if ONLY_PROGRAM_CODE is not None:
        code = str(ONLY_PROGRAM_CODE).strip()
        print(f"  [! TEK KOD MODU AKTIF] Kod: {code}")
        print("=" * 70)

        cursor.execute("""
            SELECT
                p.id AS program_id,
                p.program_code,
                p.program_name_raw,
                u.name AS university_name,
                ps.quota,
                ps.base_score,
                ps.success_rank,
                ps.data_status
            FROM programs p
            LEFT JOIN universities u ON p.university_id = u.id
            LEFT JOIN program_scores ps ON p.id = ps.program_id
            WHERE p.program_code = ?
        """, (code,))
        row = cursor.fetchone()

        if not row:
            print(f"  [X] program_code = '{code}' bulunamadi!")
            conn.close()
            return

        (program_id, program_code_db, program_name_raw, university_name,
         db_quota, db_base_score, db_success_rank, db_data_status) = row

        print(f"  program_id       : {program_id}")
        print(f"  university_name  : {university_name}")
        print(f"  program_name_raw : {program_name_raw}")
        print(f"  data_status      : {db_data_status}")
        print()
        print(f"  DB ESKI DEGERLER:")
        print(f"    quota          : {fmt(db_quota, 0)}")
        print(f"    base_score     : {fmt(db_base_score)}")
        print(f"    success_rank   : {fmt(db_success_rank, 0)}")
        print("-" * 70)

        # API istegi
        try:
            response = requests.post(
                API_URL,
                headers=get_headers(code),
                json=get_payload(code),
                timeout=20,
            )
            if response.status_code != 200:
                print(f"  [X] HTTP Hata: {response.status_code}")
                conn.close()
                return

            data = response.json()
            if "content" not in data or len(data["content"]) == 0:
                print("  [X] API content bos dondu!")
                conn.close()
                return

            item = data["content"][0]
            api_min_puan = clean_float(item.get("minPuan"))
            api_basari_sirasi = clean_int(item.get("basariSirasi"))
            api_kontenjan = clean_int(item.get("kontenjan"))
            api_uni = item.get("universiteAdi", "?")
            api_birim = item.get("birimAdi", "?")

            print(f"  API DEGERLERI:")
            print(f"    universiteAdi  : {api_uni}")
            print(f"    birimAdi       : {api_birim}")
            print(f"    kontenjan      : {fmt(api_kontenjan, 0)}")
            print(f"    minPuan        : {fmt(api_min_puan)}")
            print(f"    basariSirasi   : {fmt(api_basari_sirasi, 0)}")
            print("-" * 70)

            if api_min_puan is not None and api_basari_sirasi is not None:
                cursor.execute("""
                    UPDATE program_scores
                    SET base_score = ?,
                        success_rank = ?,
                        data_status = 'complete'
                    WHERE program_id = ?
                """, (api_min_puan, api_basari_sirasi, program_id))
                conn.commit()

                print(f"  GUNCELLEME SONUCU:")
                print(f"    base_score     : {fmt(db_base_score)} -> {fmt(api_min_puan)}")
                print(f"    success_rank   : {fmt(db_success_rank, 0)} -> {fmt(api_basari_sirasi, 0)}")
                print(f"    data_status    : {db_data_status} -> complete")

                if api_kontenjan is not None and db_quota is not None and int(db_quota) != api_kontenjan:
                    print(f"    [!] Kontenjan farki: DB={db_quota}, API={api_kontenjan} (guncellenmedi)")

                print()
                print("  [OK] Guncelleme basarili.")
            else:
                print(f"  [!] API'de minPuan veya basariSirasi bos. Guncelleme yapilmadi.")

        except Exception as e:
            print(f"  [X] Hata: {e}")

        conn.close()
        print("=" * 70)
        return

    # -- Tum programlari cek ---------------------------------------------------
    cursor.execute("""
        SELECT
            p.id AS program_id,
            p.program_code,
            p.program_name_raw,
            u.name AS university_name,
            ps.quota,
            ps.base_score,
            ps.success_rank,
            ps.data_status
        FROM programs p
        LEFT JOIN universities u ON p.university_id = u.id
        LEFT JOIN program_scores ps ON p.id = ps.program_id
        WHERE p.program_code IS NOT NULL
        ORDER BY p.id ASC
    """)
    all_programs = cursor.fetchall()
    total_programs = len(all_programs)

    print(f"  [i] Toplam program sayisi (program_code dolu): {total_programs}")

    if TEST_LIMIT is not None:
        programs_to_process = all_programs[:TEST_LIMIT]
        print(f"  [! TEST MODU] Sadece ilk {TEST_LIMIT} program islenecek.")
    else:
        programs_to_process = all_programs
        print(f"  [TAM MOD] Tum {total_programs} program islenecek.")

    print("=" * 70)

    # -- Sayaclar --------------------------------------------------------------
    processed_count = 0
    api_found_count = 0
    updated_count = 0
    not_found_count = 0
    api_empty_count = 0
    error_count = 0
    quota_mismatch_count = 0

    # -- Ana dongu -------------------------------------------------------------
    for row in programs_to_process:
        (
            program_id,
            program_code,
            program_name_raw,
            university_name,
            db_quota,
            db_base_score,
            db_success_rank,
            db_data_status,
        ) = row

        processed_count += 1
        program_code = str(program_code).strip()

        # Sondaki .0 temizligi
        if program_code.endswith(".0"):
            program_code = program_code[:-2]

        print(
            f"  [{processed_count}/{len(programs_to_process)}] "
            f"Kod: {program_code} ...",
            end="",
            flush=True,
        )

        headers = get_headers(program_code)
        payload = get_payload(program_code)

        try:
            time.sleep(REQUEST_DELAY)

            response = requests.post(
                API_URL, headers=headers, json=payload, timeout=20
            )

            if response.status_code != 200:
                error_count += 1
                print(f" HTTP {response.status_code}")
                logger_errors.error(
                    f"HTTP HATA | Kod: {program_code} | HTTP: {response.status_code} | "
                    f"Yanit: {response.text[:200]}"
                )
                continue

            data = response.json()

            if "content" not in data or len(data["content"]) == 0:
                not_found_count += 1
                print(" content bos")
                logger_not_found.info(
                    f"BULUNAMADI | Kod: {program_code} | "
                    f"Uni: {university_name} | Program: {program_name_raw} | "
                    f"API content bos dondu."
                )
                continue

            item = data["content"][0]
            api_found_count += 1

            api_min_puan = clean_float(item.get("minPuan"))
            api_basari_sirasi = clean_int(item.get("basariSirasi"))
            api_kontenjan = clean_int(item.get("kontenjan"))
            api_uni = item.get("universiteAdi", "?")
            api_birim = item.get("birimAdi", "?")

            # -- Kontenjan farki kontrolu --------------------------------------
            if api_kontenjan is not None and db_quota is not None:
                if int(db_quota) != api_kontenjan:
                    quota_mismatch_count += 1
                    logger_mismatch.info(
                        f"KONTENJAN FARKI | Kod: {program_code} | "
                        f"Uni: {api_uni} | Program: {api_birim} | "
                        f"DB: {db_quota} | API: {api_kontenjan}"
                    )

            # -- Puan ve siralama guncelleme -----------------------------------
            if api_min_puan is not None and api_basari_sirasi is not None:
                # Guncelle
                cursor.execute(
                    """
                    UPDATE program_scores
                    SET base_score = ?,
                        success_rank = ?,
                        data_status = 'complete'
                    WHERE program_id = ?
                    """,
                    (api_min_puan, api_basari_sirasi, program_id),
                )
                conn.commit()
                updated_count += 1

                # Degisiklik detayini logla
                changed_parts = []
                if db_base_score is not None and abs(db_base_score - api_min_puan) > 0.001:
                    changed_parts.append(
                        f"puan: {fmt(db_base_score)}->{fmt(api_min_puan)}"
                    )
                elif db_base_score is None:
                    changed_parts.append(f"puan: NULL->{fmt(api_min_puan)}")

                if db_success_rank is not None and int(db_success_rank) != api_basari_sirasi:
                    changed_parts.append(
                        f"sira: {db_success_rank}->{api_basari_sirasi}"
                    )
                elif db_success_rank is None:
                    changed_parts.append(f"sira: NULL->{api_basari_sirasi}")

                change_info = " | ".join(changed_parts) if changed_parts else "degisiklik yok (ayni deger)"

                logger_updated.info(
                    f"GUNCELLENDI | Kod: {program_code} | "
                    f"Uni: {api_uni} | Program: {api_birim} | "
                    f"{change_info}"
                )

                print(f" [OK] guncellendi")

            else:
                # API'de puan/sira bos - dokunma
                api_empty_count += 1
                print(f" API puan/sira bos, atlanildi")
                logger_not_found.info(
                    f"API BOS | Kod: {program_code} | "
                    f"Uni: {api_uni} | Program: {api_birim} | "
                    f"minPuan={item.get('minPuan')} basariSirasi={item.get('basariSirasi')}"
                )

        except requests.exceptions.Timeout:
            error_count += 1
            print(" TIMEOUT")
            logger_errors.error(f"TIMEOUT | Kod: {program_code}")

        except requests.exceptions.ConnectionError as e:
            error_count += 1
            print(" BAGLANTI HATASI")
            logger_errors.error(
                f"BAGLANTI HATASI | Kod: {program_code} | Hata: {str(e)}"
            )

        except Exception as e:
            error_count += 1
            print(f" HATA: {e}")
            logger_errors.error(
                f"SISTEM HATASI | Kod: {program_code} | Hata: {str(e)}"
            )

    conn.close()

    # -- Sonuc raporu ----------------------------------------------------------
    print()
    print("=" * 70)
    print("  ISLEM SONUC RAPORU")
    print("=" * 70)
    print(f"  Toplam Program Sayisi            : {total_programs}")
    print(f"  Islenen Program Sayisi           : {processed_count}")
    print(f"  API'den Veri Bulunan Program      : {api_found_count}")
    print(f"  Guncellenen Kayit                : {updated_count}")
    print(f"  API'de Puan/Sira Bos             : {api_empty_count}")
    print(f"  API Content Bos (bulunamadi)     : {not_found_count}")
    print(f"  Hata Sayisi                      : {error_count}")
    print(f"  Kontenjan Farki Goruldu          : {quota_mismatch_count}")
    print("=" * 70)
    print(f"  Log dosyalari:")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_score_overwrite_updated.log')}")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_score_overwrite_mismatch.log')}")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_score_overwrite_not_found.log')}")
    print(f"    - {os.path.join(LOG_DIR, 'yokatlas_score_overwrite_errors.log')}")
    print("=" * 70)


if __name__ == "__main__":
    main()
