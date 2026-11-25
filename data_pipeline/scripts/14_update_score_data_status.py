"""
14_update_score_data_status.py
program_scores tablosundaki base_score ve success_rank değerlerine göre
data_status kolonunu günceller.

Kurallar:
  - base_score NOT NULL ve success_rank NOT NULL → 'complete'
  - base_score IS NULL ve success_rank IS NULL  → 'no_placement'
  - base_score IS NULL ve success_rank NOT NULL  → 'missing_score'
  - base_score NOT NULL ve success_rank IS NULL  → 'missing_rank'
"""

import os
import sys
import sqlite3

# ── Konfigürasyon ─────────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")


def main():
    print("=" * 60)
    print("  DATA STATUS GÜNCELLEME")
    print("=" * 60)

    if not os.path.exists(DB_DOSYASI):
        print(f"  [X] SQLite veritabanı bulunamadı: {DB_DOSYASI}")
        sys.exit(1)

    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # ── data_status kolonu yoksa ekle ─────────────────────────────────────
    cursor.execute("PRAGMA table_info(program_scores)")
    columns = [row[1] for row in cursor.fetchall()]

    if "data_status" not in columns:
        cursor.execute("ALTER TABLE program_scores ADD COLUMN data_status TEXT")
        conn.commit()
        print("  [+] data_status kolonu eklendi.")
    else:
        print("  [i] data_status kolonu zaten mevcut.")

    # ── data_status güncelleme ────────────────────────────────────────────
    # 1) complete
    cursor.execute("""
        UPDATE program_scores
        SET data_status = 'complete'
        WHERE base_score IS NOT NULL AND success_rank IS NOT NULL
    """)
    complete_count = cursor.rowcount

    # 2) no_placement
    cursor.execute("""
        UPDATE program_scores
        SET data_status = 'no_placement'
        WHERE base_score IS NULL AND success_rank IS NULL
    """)
    no_placement_count = cursor.rowcount

    # 3) missing_score
    cursor.execute("""
        UPDATE program_scores
        SET data_status = 'missing_score'
        WHERE base_score IS NULL AND success_rank IS NOT NULL
    """)
    missing_score_count = cursor.rowcount

    # 4) missing_rank
    cursor.execute("""
        UPDATE program_scores
        SET data_status = 'missing_rank'
        WHERE base_score IS NOT NULL AND success_rank IS NULL
    """)
    missing_rank_count = cursor.rowcount

    conn.commit()
    conn.close()

    # ── Sonuç Raporu ──────────────────────────────────────────────────────
    total = complete_count + no_placement_count + missing_score_count + missing_rank_count
    print("=" * 60)
    print("  SONUÇ RAPORU")
    print("=" * 60)
    print(f"  complete       : {complete_count}")
    print(f"  no_placement   : {no_placement_count}")
    print(f"  missing_score  : {missing_score_count}")
    print(f"  missing_rank   : {missing_rank_count}")
    print(f"  -------------------------")
    print(f"  TOPLAM         : {total}")
    print("=" * 60)


if __name__ == "__main__":
    main()
