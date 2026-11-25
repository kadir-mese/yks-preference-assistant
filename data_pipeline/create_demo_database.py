"""Build the portable demo database from the schema and invented records only."""
from pathlib import Path
import sqlite3


def create_demo_database():
    pipeline = Path(__file__).resolve().parent
    target = pipeline.parent / "mobile_app/assets/database/app_database_v3.sqlite"
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix(".sqlite.tmp")
    if temporary.exists():
        raise FileExistsError(f"Remove the incomplete demo build first: {temporary}")

    database = sqlite3.connect(temporary)
    try:
        with database:
            database.executescript((pipeline / "schema.sql").read_text(encoding="utf-8"))
            database.execute("PRAGMA foreign_keys = ON")
            database.executemany(
                "INSERT INTO universities (id, name, city, type) VALUES (?, ?, ?, ?)",
                [(1, "Demo Kuzey Üniversitesi", "Demo Kuzey", "Devlet"),
                 (2, "Demo Güney Üniversitesi", "Demo Güney", "Vakıf")],
            )
            database.executemany(
                """INSERT INTO programs (id, program_code, university_id, program_name_raw,
                   department_base_name, score_type, education_type, language, scholarship_type, city)
                   VALUES (?, ?, ?, ?, ?, ?, 'Normal Öğretim', 'Türkçe', ?, ?)""",
                [(1, "DEMO-001", 1, "Demo Bilgisayar Mühendisliği", "Bilgisayar Mühendisliği", "SAY", "Yok", "Demo Kuzey"),
                 (2, "DEMO-002", 1, "Demo Elektronik", "Elektronik", "SAY", "Yok", "Demo Kuzey"),
                 (3, "DEMO-003", 2, "Demo İşletme", "İşletme", "EA", "Burslu", "Demo Güney"),
                 (4, "DEMO-004", 2, "Demo Tasarım", "Tasarım", "SÖZ", "Yok", "Demo Güney")],
            )
            database.executemany(
                """INSERT INTO program_scores (program_id, year, quota, base_score, success_rank, data_status)
                   VALUES (?, 2025, ?, ?, ?, 'SYNTHETIC')""",
                [(1, 55, 420.0, 20000), (2, 30, 380.0, 40000), (3, 22, 350.0, 60000), (4, 15, None, None)],
            )
            database.executemany(
                """INSERT INTO program_score_history (program_id, year, quota, base_score, success_rank, source, created_at)
                   VALUES (1, ?, ?, ?, ?, 'SYNTHETIC', '2025-01-01 00:00:00')""",
                [(2023, 50, 403.0, 27000), (2024, 53, 414.0, 23000), (2025, 55, 420.0, 20000)],
            )
            database.executemany(
                """INSERT INTO city_profiles (city_name, cost_level, rent_level, transportation,
                   student_life_level, climate, summary, source_note, updated_year)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 'SYNTHETIC', 2025)""",
                [("Demo Kuzey", "Orta", "Düşük", "Örnek otobüs hattı", "Orta", "Serin", "Kurgusal şehir profili."),
                 ("Demo Güney", "Düşük", "Orta", "Örnek tren hattı", "Yüksek", "Ilık", "Kurgusal şehir profili.")],
            )
            if database.execute("PRAGMA foreign_key_check").fetchone():
                raise RuntimeError("The generated demo violates a foreign key")
            database.execute("PRAGMA user_version = 1")
    finally:
        database.close()
    temporary.replace(target)
    print(f"Built synthetic demo database: {target.name}")


if __name__ == "__main__":
    create_demo_database()
