"""
13_check_data_quality.py
Veritabanındaki veri kalitesini ve eksik puan/başarı sırası istatistiklerini kontrol eder.
"""

import os
import sys
import sqlite3

# ── Yollar ────────────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")

AYIRICI = "=" * 60


def main():
    print(f"\n{AYIRICI}")
    print("  VERİ KALİTESİ VE EKSİK VERİ RAPORU")
    print(AYIRICI)

    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] Veritabanı bulunamadı: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    try:
        # Toplam sayılar
        cursor.execute("SELECT COUNT(*) FROM universities")
        uni_count = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM programs")
        prog_count = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM program_scores")
        score_count = cursor.fetchone()[0]

        print(f"  Toplam Üniversite Sayısı : {uni_count}")
        print(f"  Toplam Program Sayısı    : {prog_count}")
        print(f"  Toplam Puan Kaydı Sayısı : {score_count}")
        print("-" * 60)

        # Eksik veri analizi
        cursor.execute("SELECT COUNT(*) FROM program_scores WHERE base_score IS NULL")
        missing_score = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM program_scores WHERE success_rank IS NULL")
        missing_rank = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM program_scores WHERE quota IS NULL")
        missing_quota = cursor.fetchone()[0]

        score_pct = (missing_score / score_count * 100) if score_count > 0 else 0
        rank_pct = (missing_rank / score_count * 100) if score_count > 0 else 0
        quota_pct = (missing_quota / score_count * 100) if score_count > 0 else 0

        print(f"  Eksik Taban Puanı Sayısı : {missing_score:<6} ({score_pct:.2f}%)")
        print(f"  Eksik Başarı Sırası Sayı : {missing_rank:<6} ({rank_pct:.2f}%)")
        print(f"  Eksik Kontenjan Sayısı   : {missing_quota:<6} ({quota_pct:.2f}%)")
        print("-" * 60)

        # Muş Alparslan Yazılım Mühendisliği Kontrolü
        cursor.execute("""
            SELECT p.program_code, p.program_name_raw, u.name, ps.quota, ps.base_score, ps.success_rank
            FROM programs p
            JOIN program_scores ps ON ps.program_id = p.id
            JOIN universities u ON u.id = p.university_id
            WHERE u.name LIKE '%MUŞ ALPARSLAN%'
              AND p.department_base_name LIKE '%Yazılım%'
        """)
        row = cursor.fetchone()
        print("  Örnek Kontrol (Muş Alparslan Üni. - Yazılım Müh.):")
        if row:
            print(f"    Kod: {row[0]} | Kontenjan: {row[3]} | Puan: {row[4]} | Sıra: {row[5]}")
        else:
            print("    [!] Muş Alparslan Yazılım Mühendisliği kaydı bulunamadı!")

        # Bilkent Bilgisayar Mühendisliği Kontrolü
        cursor.execute("""
            SELECT p.program_code, p.program_name_raw, u.name, ps.quota, ps.base_score, ps.success_rank
            FROM programs p
            JOIN program_scores ps ON ps.program_id = p.id
            JOIN universities u ON u.id = p.university_id
            WHERE u.name LIKE '%BİLKENT%'
              AND p.department_base_name LIKE '%Bilgisayar Mühendisliği%'
            LIMIT 1
        """)
        row = cursor.fetchone()
        print("\n  Örnek Kontrol (Bilkent Üni. - Bilgisayar Müh.):")
        if row:
            print(f"    Kod: {row[0]} | Kontenjan: {row[3]} | Puan: {row[4]} | Sıra: {row[5]}")
        else:
            print("    [!] Bilkent Bilgisayar Mühendisliği kaydı bulunamadı!")

    finally:
        conn.close()

    print(f"{AYIRICI}\n")


if __name__ == "__main__":
    main()
