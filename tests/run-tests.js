'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const DATA_PATH = path.join(ROOT, 'public', 'data.js');
const historicalRecipes = require('./fixtures/historical-recipes.json');
const HTML_PATH = path.join(ROOT, 'public', 'index.html');

global.window = {};
require(DATA_PATH);
const DATA = global.window.CW_DATA;

function fail(message) { throw new Error(message); }
function almostEqual(a, b, eps = 1e-9) { assert(Math.abs(Number(a) - Number(b)) <= eps, `${a} != ${b}`); }
function plain(obj) { return JSON.parse(JSON.stringify(obj)); }
function cleanNum(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return null;
  if (Math.abs(n - Math.round(n)) < 1e-9) return Math.round(n);
  return Number(n.toPrecision(12));
}
function validateHistoricalRecipes() {
  const expected = historicalRecipes;
  const actual = DATA.recipes;
  const diffs = [];
  for (const [symbol, rows] of Object.entries(expected)) {
    const byLevel = Object.fromEntries((actual[symbol] || []).map(r => [r.level, r]));
    for (const row of rows) {
      const got = byLevel[row.level];
      if (!got) { diffs.push(`${symbol}_${row.level}: missing in data.js`); continue; }
      for (const key of ['output', 'seconds', 'yieldPct']) {
        if (cleanNum(got[key]) !== cleanNum(row[key])) diffs.push(`${symbol}_${row.level} ${key}: got ${got[key]} expected ${row[key]}`);
      }
      if (JSON.stringify(got.inputs) !== JSON.stringify(row.inputs)) diffs.push(`${symbol}_${row.level} inputs: got ${JSON.stringify(got.inputs)} expected ${JSON.stringify(row.inputs)}`);
    }
  }
  if (diffs.length) fail(`Historical recipe mismatch:\n${diffs.slice(0, 50).join('\n')}`);
  assert.strictEqual(actual.MUD.find(r => r.level === 10).output, 1470, 'MUD_10 must normalize planilha 1.47K to 1470');
  assert.strictEqual(actual.MUD.find(r => r.level === 10).inputs[0].amount, 4410, 'MUD_10 input must match sheet');
  assert.strictEqual(actual.MUD.find(r => r.level === 10).seconds, 1800, 'MUD_10 cycle must match sheet duration');
}

function loadAppHooks() {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  if (!scripts.length) fail('inline app script not found');
  let script = scripts[scripts.length - 1];
  script = script.replace(/if\(document\.readyState[\s\S]*?else init\(\);/, `window.CW_TEST_HOOKS={state,withCalcScope,rowModelFromRecipe,recipeForLevel,producedRatePerHour,masteryLevel,workshopStars,customBoostPct,currentDoubleBoostActive,currentEarthTokenDouble,profilePayload,applyProfile,CUSTOM_TABS,EARTH_FACTORY_BLOCK,WATER_FACTORY_BLOCK,FIRE_FACTORY_BLOCK};`);
  const mem = {};
  const fakeLocalStorage = {
    getItem: key => Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : null,
    setItem: (key, value) => { mem[key] = String(value); },
    removeItem: key => { delete mem[key]; }
  };
  const VOYA_FEE_PCT = 2.5;
  const economyState = { buySlippagePct: 0.5, sellSlippagePct: 0.5, buySlippageEnabled: false, sellSlippageEnabled: false, batteryCoinCost: 2, powerPricePer100k: 10, voyaFeePct: VOYA_FEE_PCT, feeSchemaVersion: 2 };
  const economy = {
    buyRate: () => economyState.buySlippageEnabled ? (VOYA_FEE_PCT + economyState.buySlippagePct) / 100 : 0,
    sellRate: () => economyState.sellSlippageEnabled ? (VOYA_FEE_PCT + economyState.sellSlippagePct) / 100 : 0,
    get: () => ({ ...economyState }),
    save: next => { Object.assign(economyState, next || {}); economy.saved = { ...economyState }; return economy.get(); },
    energyCostPerCycle: (symbol, level, energyByLevelMap) => {
      const sym = String(symbol || '').toUpperCase();
      if (['EARTH', 'WATER', 'FIRE'].includes(sym)) return 0;
      const lvData = energyByLevelMap?.[sym]?.[level] || energyByLevelMap?.[sym]?.[String(level)];
      const power = Number(lvData?.powerPerCycle) || 0;
      return power * economyState.powerPricePer100k / 100000;
    },
    energyCostPerHour: (symbol, level, durationSec, energyByLevelMap) => {
      const sec = Number(durationSec) || 0;
      return sec > 0 ? economy.energyCostPerCycle(symbol, level, energyByLevelMap) * 3600 / sec : 0;
    }
  };
  const context = {
    console,
    URLSearchParams,
    window: { CW_DATA: DATA, CW_ECONOMY: economy },
    localStorage: fakeLocalStorage,
    document: {
      readyState: 'loading',
      addEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ dataset: {}, className: '', innerHTML: '' })
    },
    setInterval: () => null,
    clearInterval: () => {},
    fetch: () => Promise.reject(new Error('fetch disabled in tests')),
    alert: () => {},
    confirm: () => true
  };
  vm.runInNewContext(script, context, { filename: 'public/index.html' });
  const hooks = context.window.CW_TEST_HOOKS;
  hooks.localStorage = fakeLocalStorage;
  hooks.economy = economy;
  hooks.__localStorageMem = mem;
  return hooks;
}
function setPrices(hooks, prices) {
  hooks.state.prices = {};
  for (const [symbol, tokenCoin] of Object.entries(prices)) hooks.state.prices[symbol] = { tokenCoin, change1h: 0, change24h: 0, volumeHrUsd: 0, volumeHrCoin: 0 };
  hooks.state.api = { coinUsd: 1 };
}

function validateFactorySlotLimits() {
  const h = loadAppHooks();
  const toMap = rows => Object.fromEntries(rows.map(row => [row.symbol, row.max]));
  assert.deepStrictEqual(toMap(h.EARTH_FACTORY_BLOCK), { SCREWS: 2, STEEL: 3, COPPER: 4, SAND: 4, CLAY: 4, MUD: 4, EARTH: 1 }, 'Earth slot machine caps must match requested config');
  assert.deepStrictEqual(toMap(h.WATER_FACTORY_BLOCK), { OIL: 2, FUEL: 2, GAS: 3, OXYGEN: 3, ALGAE: 3, SEAWATER: 4, WATER: 1 }, 'Water slot machine caps must match requested config');
  assert.deepStrictEqual(toMap(h.FIRE_FACTORY_BLOCK), { FIBERGLASS: 2, SULFUR: 2, GLASS: 3, LAVA: 3, HEAT: 4, FIRE: 1 }, 'Fire slot machine caps must match requested config');
}

function validateCalculationLogic() {
  const h = loadAppHooks();
  setPrices(h, { EARTH: 1, MUD: 10, CLAY: 200, SAND: 800, COPPER: 10000, STEEL: 60000, SCREWS: 1000000 });
  h.state.levels = {};
  h.state.boosts = {};
  h.state.mastery = { MUD: 9, CLAY: 0 };
  h.state.workshop = { MUD: 2.5 };
  h.withCalcScope('table', () => {
    let mud = h.rowModelFromRecipe('MUD', h.recipeForLevel('MUD', 1));
    almostEqual(mud.outputTotal, 10);
    almostEqual(mud.inputsTotal, 3 * 0.95);
    h.economy.save({ buySlippageEnabled: true, sellSlippageEnabled: true });
    mud = h.rowModelFromRecipe('MUD', h.recipeForLevel('MUD', 1));
    almostEqual(mud.outputTotal, 9.7);
    almostEqual(mud.inputsTotal, 3 * 0.95 * 1.03);
    assert.strictEqual(h.masteryLevel('MUD'), 9);
    assert.strictEqual(h.workshopStars('MUD'), 2.5);
  });
}

function validateDemoAndMissingPrices() {
  require(path.join(ROOT, 'public', 'demo-prices.js'));
  const demo = global.window.CW_DEMO_PRICES;
  assert.deepStrictEqual(Object.keys(demo.prices).sort(), Object.keys(DATA.resources).sort());
  assert.strictEqual(demo.counts.ok, Object.keys(DATA.resources).length);

  const h = loadAppHooks();
  h.state.prices = demo.prices;
  const recipe = h.recipeForLevel('MUD', 1);
  const model = h.rowModelFromRecipe('MUD', recipe);
  const margin = (0.053 - 3 * 0.012) * 360;
  almostEqual(model.profitHr, margin);

  h.state.prices = { ...demo.prices, EARTH: { tokenCoin: null } };
  const missing = h.rowModelFromRecipe('MUD', recipe);
  assert.strictEqual(missing.profitHr, null);
  assert.strictEqual(missing.decision.text, 'SEM PREÇO');
}

function validateWorkersAndDoubleBoostsAreSeparate() {
  const h = loadAppHooks();
  setPrices(h, { EARTH: 1, MUD: 10, WATER: 1, SEAWATER: 10, FIRE: 1, HEAT: 10 });
  h.state.boosts = { MUD: 25, SEAWATER: 40 };
  h.state.globalDouble = false;
  h.state.earthDouble = false;
  h.state.waterDouble = false;
  h.state.fireDouble = false;
  h.state.earthTokenDouble = false;
  let mud = h.rowModelFromRecipe('MUD', h.recipeForLevel('MUD', 1));
  almostEqual(mud.mult, 1.25);
  assert.strictEqual(h.customBoostPct('MUD'), 25, 'Workers % must be the free per-token value');

  h.state.globalDouble = true;
  mud = h.rowModelFromRecipe('MUD', h.recipeForLevel('MUD', 1));
  almostEqual(mud.mult, 2.5);
  assert.strictEqual(h.state.boosts.MUD, 25, 'Global 2x must not overwrite Workers %');
  assert.strictEqual(h.currentDoubleBoostActive('SEAWATER'), true, 'Global 2x must mark every non-EARTH token as active');
  assert.strictEqual(h.currentDoubleBoostActive('EARTH'), false, 'Global 2x must not alter the exclusive EARTH token 2x');

  h.state.globalDouble = false;
  h.state.earthDouble = true;
  assert.strictEqual(h.currentDoubleBoostActive('MUD'), false, 'Retired Earth block 2x must not affect Earth-block resources');
  assert.strictEqual(h.currentDoubleBoostActive('EARTH'), false, 'Retired Earth block 2x must not alter the exclusive EARTH token 2x');
  h.state.earthTokenDouble = true;
  assert.strictEqual(h.currentDoubleBoostActive('EARTH'), true, 'EARTH token switch must control only EARTH');
  assert.strictEqual(h.currentDoubleBoostActive('SEAWATER'), false, 'Retired Earth block 2x must not affect Water resources');
  h.state.waterDouble = true;
  assert.strictEqual(h.currentDoubleBoostActive('SEAWATER'), false, 'Retired Water 2x must not affect Water resources');
  h.state.fireDouble = true;
  assert.strictEqual(h.currentDoubleBoostActive('HEAT'), false, 'Retired Fire 2x must not affect Fire resources');
}

function validateProfileSavesAllEditableTableOptions() {
  const h = loadAppHooks();
  setPrices(h, { EARTH: 1, MUD: 10, WATER: 1, SEAWATER: 10, FIRE: 1, HEAT: 10 });
  h.state.levels = { MUD: 3 };
  h.state.boosts = { MUD: 25 };
  h.state.mastery = { MUD: 4 };
  h.state.workshop = { MUD: 2.5 };
  h.state.factoryCount = { MUD: 2 };
  h.state.watchlist = { MUD: true };
  h.state.globalDouble = true;
  h.state.earthDouble = true;
  h.state.waterDouble = true;
  h.state.fireDouble = false;
  h.state.earthTokenDouble = true;
  h.localStorage.setItem('craftworld.advanced.matrix.v1', JSON.stringify({ masteryBySymbol: { MUD: 7, CLAY: 2 }, note: 'matrix profile test' }));

  const payload = h.profilePayload();
  assert.strictEqual(payload.version, 'beta2.0.0', 'profiles must use beta2.0.0 payload version');
  assert.deepStrictEqual(plain(payload.levels), { MUD: 3 }, 'profile must save machine levels');
  assert.deepStrictEqual(plain(payload.workersPct), { MUD: 25 }, 'profile must save Workers % independently');
  assert.deepStrictEqual(plain(payload.mastery), { MUD: 4 }, 'profile must save mastery');
  assert.deepStrictEqual(plain(payload.workshop), { MUD: 2.5 }, 'profile must save workshop stars');
  assert.deepStrictEqual(plain(payload.factoryCount), { MUD: 2 }, 'profile must save machine quantities');
  assert.deepStrictEqual(plain(payload.doubleBoosts), { global: true, earthToken: true }, 'profile must save only active 2x switches');
  assert.strictEqual(payload.economy.buySlippagePct, 0.5, 'profile must save editable slippage separately from the fixed Voya fee');
  assert.strictEqual(payload.economy.voyaFeePct, 2.5, 'profile must include the fixed Voya fee used by marketplace tax calculations');
  assert.strictEqual(payload.economy.buySlippageEnabled, false, 'profiles must save whether buy slippage is enabled');
  assert.strictEqual(payload.economy.sellSlippageEnabled, false, 'profiles must save whether sell slippage is enabled');
  assert.deepStrictEqual(plain(payload.factoryMatrix), { masteryBySymbol: { MUD: 7, CLAY: 2 }, note: 'matrix profile test' }, 'profile must save Factory Matrix config');
  assert.deepStrictEqual(plain(payload.matrixConfig), plain(payload.factoryMatrix), 'profile must keep a backwards-compatible matrix config alias');

  h.state.levels = {};
  h.state.boosts = {};
  h.state.mastery = {};
  h.state.workshop = {};
  h.state.factoryCount = {};
  h.state.watchlist = {};
  h.state.globalDouble = false;
  h.state.earthDouble = false;
  h.state.waterDouble = false;
  h.state.fireDouble = true;
  h.state.earthTokenDouble = false;
  h.localStorage.removeItem('craftworld.advanced.matrix.v1');
  h.applyProfile(payload);

  assert.deepStrictEqual(plain(h.state.levels), { MUD: 3 }, 'loading a profile must restore machine levels');
  assert.deepStrictEqual(plain(h.state.boosts), { MUD: 25 }, 'loading a profile must restore Workers %');
  assert.deepStrictEqual(plain(h.state.mastery), { MUD: 4 }, 'loading a profile must restore mastery');
  assert.deepStrictEqual(plain(h.state.workshop), { MUD: 2.5 }, 'loading a profile must restore workshop stars');
  assert.deepStrictEqual(plain(h.state.factoryCount), { MUD: 2 }, 'loading a profile must restore machine quantities');
  assert.deepStrictEqual(plain(h.state.watchlist), { MUD: true }, 'loading a profile must restore watchlist');
  assert.strictEqual(h.state.globalDouble, true, 'loading a profile must restore global 2x');
  assert.strictEqual(h.state.earthDouble, false, 'loading a profile must keep retired Earth block 2x disabled');
  assert.strictEqual(h.state.earthTokenDouble, true, 'loading a profile must restore the exclusive EARTH token 2x');
  assert.strictEqual(h.state.waterDouble, false, 'loading a profile must keep retired Water 2x disabled');
  assert.strictEqual(h.state.fireDouble, false, 'loading a profile must keep retired Fire 2x disabled');
  assert.deepStrictEqual(JSON.parse(h.localStorage.getItem('craftworld.advanced.matrix.v1')), { masteryBySymbol: { MUD: 7, CLAY: 2 }, note: 'matrix profile test' }, 'loading a profile must restore Factory Matrix config');
}


function validateRowPowerCostUsesSelectedRecipeLevel() {
  const h = loadAppHooks();
  setPrices(h, { EARTH: 1, MUD: 10, CLAY: 200, SAND: 800, COPPER: 10000 });
  h.state.levels = { COPPER: 1 };
  h.economy.save({ powerPricePer100k: 100 });
  h.withCalcScope('table', () => {
    const lv1 = h.rowModelFromRecipe('COPPER', h.recipeForLevel('COPPER', 1));
    const lv4 = h.rowModelFromRecipe('COPPER', h.recipeForLevel('COPPER', 4));
    almostEqual(lv1.energyCostCycle, 250 * 100 / 100000);
    almostEqual(lv4.energyCostCycle, 1560 * 100 / 100000);
    assert.notStrictEqual(lv1.energyCostCycle, lv4.energyCostCycle, 'Power cost in rows must follow the selected/previewed machine level');
  });
}

function validatePowerCostScalingMatchesRawrToolsBaseline() {
  const data = DATA;
  const expectedKw = {
    COPPER:250, SEAWATER:312.5, HEAT:400, ALGAE:833.3, LAVA:1041.9, CERAMICS:1112,
    STEEL:416.7, OXYGEN:1233.3, GLASS:1372.2, GAS:1979.2, STONE:2262.5, STEAM:3125,
    SCREWS:520.8, FUEL:2678.6, CEMENT:2753.9, OIL:2734.4, ACID:2754.6, SULFUR:2916.7,
    PLASTICS:2589.3, FIBERGLASS:2656.3, ENERGY:2546.3, HYDROGEN:2864.6, DYNAMITE:2976.2
  };
  for (const [symbol, expected] of Object.entries(expectedKw)) {
    const lv1 = data.advanced.energyByLevel[symbol][1];
    const sec = data.recipes[symbol][0].seconds;
    almostEqual(lv1.powerPerCycle * 3600 / sec, expected, 0.15);
  }
  assert.strictEqual(data.advanced.energyByLevel.HEAT[1].powerPerCycle, 1000, 'HEAT level 1 must be 1000 power/cycle, not stale 1');
  assert.strictEqual(data.advanced.energyByLevel.COPPER[4].powerPerCycle, 1560, 'COPPER level 4 must scale 1.56K to 1560 power/cycle');
  assert.strictEqual(data.advanced.energyByLevel.MUD[26].powerPerCycle, 1017, 'MUD level 26 must scale 1.017K to 1017 power/cycle');
  assert.strictEqual(data.advanced.energyByLevel.CLAY[40].powerPerCycle, 3820, 'CLAY level 40 must match RawrTools power/cycle');
  assert.strictEqual(data.advanced.energyByLevel.SAND[35].powerPerCycle, 7588, 'SAND level 35 must match RawrTools power/cycle');
  assert.strictEqual(data.advanced.energyByLevel.EARTH[8].powerPerCycle, 1, 'EARTH mine level 8 must have its RawrTools power/cycle entry');
}

function validatePriceRefreshResilience() {
  const server = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  assert(!server.includes('if(!coinUsd) throw new Error(`Não foi possível obter COIN/USD'), 'server must not abort the whole price refresh only because COIN/USD failed');
  assert(server.includes('mantendo atualização em COIN'), 'server should continue updating token prices in COIN when COIN/USD is temporarily unavailable');
  assert(server.includes('diagnostics = warnings'), 'server should preserve diagnostics for partial price refresh failures');
  assert(html.includes('Preços atualizados; erro na tela'), 'frontend refresh should not classify a render failure as a price-fetch failure');
  assert(html.includes('render(); if(window.CW_ADVANCED?.renderAll) window.CW_ADVANCED.renderAll();'), 'price refresh must re-render advanced tabs so Factory Matrix uses updated prices');
}


function validateFactoryMatrixLayoutAndControls() {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const advanced = fs.readFileSync(path.join(ROOT, 'public', 'advanced.js'), 'utf8');
  assert(advanced.includes('Array.from({length:50}'), 'Factory Matrix must render levels 1 through 50');
  assert(advanced.includes('COIN / HORA • POR FÁBRICA'), 'Factory Matrix must use the Portuguese RAWR-style header');
  assert(advanced.includes('2x boost geral'), 'Factory Matrix header must include only the global 2x control');
  assert(!html.includes('id="earthDoubleBoost"'), 'top-level 2x Earth button must be removed');
  assert(!html.includes('id="waterDoubleBoost"'), 'top-level 2x Water button must be removed');
  assert(!html.includes('id="fireDoubleBoost"'), 'top-level 2x Fire button must be removed');
  assert(advanced.includes('matrixSellSlippage'), 'Factory Matrix header must include sell slippage');
  assert(advanced.includes('Voya fee fixa de 2,50%'), 'Factory Matrix must explain Voya fee in slippage tooltips/notes');
  assert(advanced.includes('matrixPowerPrice'), 'Factory Matrix header must include Power price');
  assert(advanced.includes('livePrice') && advanced.includes('strictPrices:true'), 'Factory Matrix calculations must use live updated prices and avoid silently treating missing prices as zero');
  assert(!advanced.includes("economyControls('matrix')"), 'Factory Matrix must not show the full economy controls panel');
  assert(!advanced.includes('matrixSpeed'), 'Factory Matrix must not expose the old generic speed input');
  assert(!advanced.includes('matrixApply'), 'Factory Matrix must not expose the old apply button');
}


function validatePowerCalculatorAndEconomyPlacement() {
  const html = fs.readFileSync(HTML_PATH, 'utf8');
  const advanced = fs.readFileSync(path.join(ROOT, 'public', 'advanced.js'), 'utf8');
  assert(!html.includes('<div id="globalEconomyPanel" class="settings-panel economy-panel">'), 'global header must not contain the old economy/tax controls');
  assert(html.includes('class="table-economy-panel"'), 'table tab must contain the dedicated economy controls panel');
  assert(html.includes('Bateria / COIN'), 'table economy panel must keep the battery/coin editable option');
  assert(html.includes('Aplicar taxas'), 'table economy panel must keep the apply rates button');
  assert(html.includes('Voya fee fixa 2,50%'), 'table economy panel must explain the fixed Voya fee');
  assert(html.includes('tax-info-icon'), 'slippage options must include hover help icons');
  assert(!advanced.includes("economyControls('power')"), 'Power Calculator must not render the old shared economy controls');
  assert(!advanced.includes('advBuySlippage'), 'slippage edit controls must be exclusive to the Tables tab');
  assert(advanced.includes('Produção passiva'), 'Power Calculator must include the passive production section');
  assert(advanced.includes('Plantas de Power'), 'Power Calculator must include the power plants section');
  assert(advanced.includes('Packs de Power'), 'Power Calculator must include the power packs section');
  assert(advanced.includes('COIN / 100k Power'), 'Power Calculator must compare sources normalized to COIN / 100k Power');
  assert(advanced.includes('AIRSTREAM') && advanced.includes('SUNFORGE') && advanced.includes('STEAMFORGE') && advanced.includes('REACTOR'), 'Power Calculator must cover the same plant groups as RAWRTools');
}

validateHistoricalRecipes();
validateFactorySlotLimits();
validateCalculationLogic();
validateDemoAndMissingPrices();
validateWorkersAndDoubleBoostsAreSeparate();
validateProfileSavesAllEditableTableOptions();
validatePriceRefreshResilience();
validatePowerCostScalingMatchesRawrToolsBaseline();
validateRowPowerCostUsesSelectedRecipeLevel();
validateFactoryMatrixLayoutAndControls();
validatePowerCalculatorAndEconomyPlacement();
console.log('All tests passed: data, slot limits, exclusive EARTH boost, profile save/load, matrix layout, power calculator, table economy placement, calculations and refresh resilience are stable.');
