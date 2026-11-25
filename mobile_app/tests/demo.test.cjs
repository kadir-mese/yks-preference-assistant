const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { before, after, test } = require('node:test');
const ts = require('typescript');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'yks-synthetic-'));
const seed = path.resolve(__dirname, '../assets/database/app_database_v3.sqlite');
const loaded = new Map();
let copyCount = 0;
const nativeAdapters = {
  'expo-file-system/legacy': {
    documentDirectory: testDirectory + '/',
    getInfoAsync: async (target) => ({ exists: fs.existsSync(target) }),
    makeDirectoryAsync: async (target) => fs.mkdirSync(target, { recursive: true }),
    copyAsync: async ({ from, to }) => {
      fs.copyFileSync(from, to);
      copyCount += 1;
    },
  },
  'expo-asset': {
    Asset: { fromModule: (file) => ({ localUri: file, downloadAsync: async () => {} }) },
  },
  'expo-sqlite': {
    openDatabaseAsync: async (name) => {
      const db = new DatabaseSync(path.join(testDirectory, 'SQLite', name));
      return {
        getAllAsync: async (sql, args = []) => db.prepare(sql).all(...args),
        getFirstAsync: async (sql, args = []) => db.prepare(sql).get(...args) ?? null,
        runAsync: async (sql, args = []) => db.prepare(sql).run(...args),
        execAsync: async (sql) => db.exec(sql),
        closeAsync: async () => db.close(),
      };
    },
  },
};

function loadSource(file) {
  if (loaded.has(file)) return loaded.get(file).exports;
  const instance = new Module(file, module);
  instance.filename = file;
  instance.require = (name) => {
    if (Object.hasOwn(nativeAdapters, name)) return nativeAdapters[name];
    if (name.endsWith('.sqlite')) return seed;
    if (name.startsWith('.')) return loadSource(path.resolve(path.dirname(file), name + '.js'));
    return require(name);
  };
  loaded.set(file, instance);
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf-8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  instance._compile(compiled.outputText, file);
  return instance.exports;
}

const source = (name) => loadSource(path.resolve(__dirname, '../src', name + '.js'));
const db = source('database/db');
const programs = source('services/programService');
const risk = source('utils/riskCalculator');
const riskService = source('services/riskService');

before(async () => db.initDatabase());
after(async () => {
  await db.closeDatabase();
  fs.rmSync(testDirectory, { recursive: true, force: true });
});

test('initializes the bundled synthetic SQLite asset', async () => {
  assert.equal(copyCount, 1);
  const row = await db.getFirst("SELECT COUNT(*) AS total FROM program_scores WHERE data_status = 'SYNTHETIC'");
  assert.equal(row.total, 4);
  assert.equal((await db.getFirst('PRAGMA integrity_check')).integrity_check, 'ok');
});

test('finds programs, universities and Turkish names', async () => {
  assert.equal((await programs.getAllUniversities()).length, 2);
  assert.deepEqual((await programs.searchPrograms('demo kuzey üniversitesi')).map((item) => item.id), [1, 2]);
  assert.equal((await programs.searchPrograms('İŞLETME'))[0].id, 3);
  assert.equal((await programs.searchPrograms('no-matching-name')).length, 0);
  assert.equal((await programs.searchPrograms('%')).length, 0);
});

test('filters by city and score type and reads score history', async () => {
  assert.deepEqual((await programs.filterPrograms({ city: 'Demo Güney', scoreType: 'EA' }))
    .map((item) => item.id), [3]);
  assert.deepEqual((await programs.getProgramScoreHistory(1)).map((item) => item.year), [2025, 2024, 2023]);
});

test('returns city profiles and handles missing inputs', async () => {
  assert.equal((await programs.getCityProfile('  DEMO KUZEY  ')).source_note, 'SYNTHETIC');
  assert.equal(await programs.getCityProfile('No city'), null);
  assert.equal(await programs.getCityProfile('-'), null);
});

test('calculates ordered risk scores and handles missing or invalid ranks', async () => {
  assert.equal(risk.calculatePlacementChance(20000, 20000), '88.00');
  assert.equal(risk.getPlacementCategory(88), 'Güvenli');
  assert.ok(Number(risk.calculatePlacementChance(15000, 20000)) >
    Number(risk.calculatePlacementChance(35000, 20000)));
  for (const rank of [0, -10, NaN, Infinity]) assert.equal(risk.calculatePlacementChance(rank, 20000), '0.00');
  assert.equal((await riskService.calculateProgramRisk(1, 20000)).risk.chance, 88);
  assert.equal((await riskService.calculateProgramRisk(999, 20000)).program, null);
});

test('adds and removes favorites without duplicate rows', async () => {
  await programs.addToFavorites(1);
  await programs.addToFavorites(1);
  assert.equal(await programs.isFavorite(1), true);
  assert.deepEqual((await programs.getFavoritePrograms()).map((item) => item.id), [1]);
  await programs.removeFromFavorites(1);
  assert.equal(await programs.isFavorite(1), false);
});

test('adds, reorders and removes preferences without duplicates', async () => {
  await Promise.all([programs.addToPreferenceList(1), programs.addToPreferenceList(2)]);
  await programs.addToPreferenceList(1);
  assert.deepEqual((await programs.getPreferenceList()).map((item) => item.id), [1, 2]);
  await programs.swapPreferenceRanks(1, 1, 2, 2);
  assert.deepEqual((await programs.getPreferenceList()).map((item) => item.id), [2, 1]);
  await programs.removeFromPreferenceList(1);
  assert.equal(await programs.isInPreferenceList(1), false);
});

test('reopening the small demo keeps favorites and preferences intact', async () => {
  await programs.addToFavorites(3);
  await db.closeDatabase();
  await db.initDatabase();
  assert.equal(copyCount, 1);
  assert.equal(await programs.isFavorite(3), true);
  assert.equal(await programs.isInPreferenceList(2), true);
});
