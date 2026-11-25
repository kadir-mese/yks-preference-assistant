-- Catalog schema extracted without records.
CREATE TABLE career_groups (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL UNIQUE
        );

CREATE TABLE city_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        city_name TEXT NOT NULL UNIQUE,
        cost_level TEXT,
        rent_level TEXT,
        transportation TEXT,
        student_life_level TEXT,
        climate TEXT,
        summary TEXT,
        source_note TEXT,
        updated_year INTEGER
    );

CREATE TABLE department_salaries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dept_name TEXT NOT NULL,
        dept_name_normalized TEXT NOT NULL,
        edu_level TEXT,
        sector TEXT,
        work_area TEXT,
        min_salary INTEGER,
        avg_salary INTEGER,
        max_salary INTEGER,
        salary_range_raw TEXT,
        year INTEGER DEFAULT 2026
    );

CREATE TABLE departments (
            id INTEGER PRIMARY KEY,
            base_name TEXT NOT NULL,
            normalized_name TEXT NOT NULL UNIQUE,
            career_group_id INTEGER,
            description TEXT,
            FOREIGN KEY (career_group_id) REFERENCES career_groups(id)
        );

CREATE TABLE favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id INTEGER NOT NULL,
            added_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (program_id) REFERENCES programs(id)
        );

CREATE TABLE job_salaries (
            id INTEGER PRIMARY KEY,
            career_group_id INTEGER NOT NULL,
            job_title TEXT NOT NULL,
            experience_level TEXT,
            min_salary REAL,
            avg_salary REAL,
            max_salary REAL,
            year INTEGER,
            confidence_level TEXT DEFAULT 'Orta',
            FOREIGN KEY (career_group_id) REFERENCES career_groups(id)
        );

CREATE TABLE preference_list (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id INTEGER NOT NULL,
            rank_order INTEGER NOT NULL,
            added_at TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (program_id) REFERENCES programs(id)
        );

CREATE TABLE program_score_history (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            program_id  INTEGER NOT NULL,
            year        INTEGER NOT NULL,
            quota       INTEGER,
            base_score  REAL,
            success_rank INTEGER,
            source      TEXT DEFAULT 'YOK_ATLAS',
            created_at  TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(program_id, year)
        );

CREATE TABLE program_scores (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id   INTEGER NOT NULL,
    year         INTEGER NOT NULL,
    quota        INTEGER,
    base_score   REAL,
    success_rank INTEGER, data_status TEXT,
    FOREIGN KEY (program_id) REFERENCES programs(id)
);

CREATE TABLE programs (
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

CREATE TABLE universities (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    type TEXT NOT NULL
);

CREATE INDEX idx_departments_career_group_id ON departments(career_group_id);

CREATE INDEX idx_dept_salary_name ON department_salaries(dept_name_normalized);

CREATE INDEX idx_dept_salary_name_exact ON department_salaries(dept_name);

CREATE INDEX idx_job_salaries_career_group_id ON job_salaries(career_group_id);

CREATE INDEX idx_program_scores_program_id ON program_scores(program_id);

CREATE INDEX idx_programs_city ON programs(city);

CREATE INDEX idx_programs_program_code ON programs(program_code);

CREATE INDEX idx_programs_score_type ON programs(score_type);

CREATE INDEX idx_programs_university_id ON programs(university_id);
