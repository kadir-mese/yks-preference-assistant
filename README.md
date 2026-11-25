# YKS Preference Assistant

## Project Overview

An Expo and React Native portfolio project for exploring Türkiye’s university program choices and building a personal YKS preference list. This release is a **synthetic demo**. It ships with four invented programs and two fictional university and city profiles.

## Key Features

- Search university and program names, including Turkish letter case.
- Filter the catalog by criteria such as city and YKS score type.
- Open program details, score history, and city profiles where data exists.
- Save favorites, build and reorder a preference list, and share a PDF export.
- Compare a valid applicant rank to a program’s reference rank for a heuristic risk label.

## Technology Stack

- **Mobile** · JavaScript, React Native 0.81.5, Expo SDK 54 and React Navigation
- **Local data** · Expo SQLite and bundled SQLite assets
- **Export** · Expo Print and Expo Sharing
- **Data pipeline** · Python, SQLite, pandas, openpyxl and Requests
- **Development** · TypeScript compiler for checked JavaScript and Node’s test runner with SQLite

## System Architecture

```mermaid
flowchart LR
    A[Schema and synthetic fixtures] --> B[Demo SQLite asset]
    C[Authorized admissions files and reference inputs] --> D[Optional Python import scripts]
    D --> E[Separate local pipeline output]
    B --> F[Expo SQLite device copy]
    F --> G[Program, city and preference services]
    G --> H[Expo navigation and screens]
    H --> I[PDF export]
```

The app copies the demo seed to a separate on-device database once. Reopening it keeps local favorites and preferences.

## Database Design

The release preserves the reviewed catalog schema without its original rows. Solid edges below represent declared foreign keys. Dashed edges show logical joins. The history table uses a unique program and year pair. City profiles are joined by city name.

```mermaid
erDiagram
    UNIVERSITIES ||--o{ PROGRAMS : offers
    PROGRAMS ||--o{ PROGRAM_SCORES : has
    PROGRAMS ||--o{ FAVORITES : saved_as
    PROGRAMS ||--o{ PREFERENCE_LIST : listed_in
    PROGRAMS ||..o{ PROGRAM_SCORE_HISTORY : has_history
    CITY_PROFILES o|..o{ PROGRAMS : describes
    CAREER_GROUPS o|--o{ DEPARTMENTS : groups
    CAREER_GROUPS ||--o{ JOB_SALARIES : describes
    DEPARTMENTS o|..o{ DEPARTMENT_SALARIES : matches_by_name
    PROGRAMS {
        int id PK
        int university_id FK
        string program_name_raw
        string score_type
        string city
    }
    PROGRAM_SCORE_HISTORY {
        int program_id
        int year
        int success_rank
    }
    PREFERENCE_LIST {
        int program_id FK
        int rank_order
    }
```

## Data Pipeline

`data_pipeline/scripts/` contains the original local import and data-quality utilities, including ÖSYM workbook processing and YÖK Atlas lookup, comparison and retry scripts. These tools assume inputs and output paths documented in their source. They can make network requests or update pipeline databases. Review them before running against authorized inputs in a separate working directory. A redistribution-approved source dataset is required for real admissions data.

For the demo, the standard-library generator requires no downloads and does not run any importer.

```bash
python data_pipeline/create_demo_database.py
```

## Preference Risk Analysis

The calculator compares applicant rank with a program’s reference rank. A smaller numerical rank represents a stronger placement position. The UI maps the ratio through a rule-based score and presents a category. Cutoffs are 88, 70 and 40 for the main category labels. A missing, non-finite or nonpositive rank cannot yield a positive score. Scores are heuristics for exploring choices, with no claim of calibration or admission probability.

## Installation

Use Node.js 24 for the test suite and Python 3 for optional demo seed regeneration. For the bundled demo, install the locked mobile dependencies and start Expo.

```bash
cd mobile_app
npm ci
npm run start
```

Use an Android emulator or device with a development client compatible with Expo SDK 54. No EAS project ID or signing credentials are supplied. For optional pipeline work, install `python -m pip install -r data_pipeline/requirements.txt` from the repository root in an isolated Python environment.

The normal `npm ci` lifecycle runs a project-owned compatibility script for Metro 0.83.3 and 0.83.7. It adapts their image header input to the patched image-size 2.0.3 API. If install scripts are disabled, run `node scripts/patch-metro-image-input.cjs` explicitly before Expo export. The script fails when it encounters an unreviewed Metro version or source layout.

## Usage

Open the app and select a YKS score type. Try `Demo Kuzey` or `İŞLETME` in search. Open a program to see its example details, then add it to favorites or to the preference list. Enter a sample rank such as `20000` to explore the heuristic. PDF reports are labelled as synthetic demo data.

## Screenshots

No device screenshots are included. Suitable views to capture with the synthetic seed include the home screen, Turkish search results, program details, city profile, favorites, and a reordered preference list or PDF preview.

## Testing

From `mobile_app/`, run:

```bash
npm run typecheck
npm test
npx expo install --check
npx expo export --platform android
```

The TypeScript command checks the JavaScript risk module. All eight tests passed against actual SQLite through test adapters for Expo native modules. They cover the bundled asset, searching and filtering, score history, city lookup, risk inputs, favorites, preference reordering and persistence. Android export passed. Physical-device checks and native PDF sharing are still pending.

## Data Sources and Limitations

The original pipeline refers to ÖSYM and YÖK Atlas. The included database contains invented records only. It does not include original workbooks, database backups, scraped responses, salary records, or personal preference data. This demo is unaffiliated with the published admissions data providers and should not be used for real university choices. Raw inputs, logs and generated pipeline outputs are ignored by Git.

## Project Status

Local portfolio release candidate. The locked dependencies passed a clean install, Expo compatibility check and Android export. The final full audit and the audit with development dependencies omitted each reported zero critical or high findings and 15 moderate package entries. The latter trace to two advisory sources in the Expo tooling dependency graph, [glob](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) and [minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249). Use reviewed assets and repository contents for builds.

The retained `mobile_app/LICENSE` credits the Expo template. A project-wide license for the custom app and Python pipeline has not been selected.
