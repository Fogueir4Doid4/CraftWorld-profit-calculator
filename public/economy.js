/**
 * economy.js — Módulo compartilhado de economia
 * Usado por index.html (via window.CW_ECONOMY) e advanced.js
 * Elimina duplicação de advancedEconomy() / economy() entre os dois arquivos.
 */
(function () {
  'use strict';

  var ECONOMY_KEY = 'craftworld.advanced.economy.v1';
  var VOYA_FEE_PCT = 2.5;
  var FEE_SCHEMA_VERSION = 2;
  var DEFAULTS = {
    batteryCoinCost: 0,
    powerPricePer100k: 0,
    // Slippage editável: a Voya fee fixa de 2,50% é somada automaticamente quando o checkbox está ligado.
    buySlippagePct: 0.5,
    sellSlippagePct: 0.5,
    buySlippageEnabled: false,
    sellSlippageEnabled: false,
    voyaFeePct: VOYA_FEE_PCT,
    feeSchemaVersion: FEE_SCHEMA_VERSION
  };

  function own(obj, key) { return !!obj && Object.prototype.hasOwnProperty.call(obj, key); }

  function normalize(raw) {
    var source = raw || {};
    var src = Object.assign({}, DEFAULTS, source);
    var legacyTotalFee = !own(source, 'feeSchemaVersion');

    src.batteryCoinCost       = Math.max(0, Number(src.batteryCoinCost)       || 0);
    src.powerPricePer100k     = Math.max(0, Number(src.powerPricePer100k)     || 0);
    src.buySlippagePct        = Math.max(0, Number(src.buySlippagePct)        || 0);
    src.sellSlippagePct       = Math.max(0, Number(src.sellSlippagePct)       || 0);

    // Migração 2.6.x -> 2.7: antes o campo editável representava a taxa total.
    // Agora ele representa apenas o slippage, e a Voya fee fixa de 2,50% entra por fora.
    if (legacyTotalFee && own(source, 'buySlippagePct')) {
      src.buySlippagePct = Math.max(0, (Number(source.buySlippagePct) || 0) - VOYA_FEE_PCT);
    }
    if (legacyTotalFee && own(source, 'sellSlippagePct')) {
      src.sellSlippagePct = Math.max(0, (Number(source.sellSlippagePct) || 0) - VOYA_FEE_PCT);
    }

    src.buySlippageEnabled    = !!src.buySlippageEnabled;
    src.sellSlippageEnabled   = !!src.sellSlippageEnabled;
    src.voyaFeePct            = VOYA_FEE_PCT;
    src.feeSchemaVersion      = FEE_SCHEMA_VERSION;
    return src;
  }

  function get() {
    try {
      return normalize(JSON.parse(localStorage.getItem(ECONOMY_KEY) || '{}') || {});
    } catch (_) {
      return normalize({});
    }
  }

  function save(next) {
    var cur = get();
    var cleaned = normalize(Object.assign({}, cur, next));
    localStorage.setItem(ECONOMY_KEY, JSON.stringify(cleaned));
    // Notifica listeners registrados
    _listeners.forEach(function (fn) { try { fn(cleaned); } catch (_) {} });
    return cleaned;
  }

  function buyRate()  { var e = get(); return e.buySlippageEnabled  ? (VOYA_FEE_PCT + Math.max(0, Number(e.buySlippagePct)  || 0)) / 100 : 0; }
  function sellRate() { var e = get(); return e.sellSlippageEnabled ? (VOYA_FEE_PCT + Math.max(0, Number(e.sellSlippagePct) || 0)) / 100 : 0; }
  function voyaFeeRate() { return VOYA_FEE_PCT / 100; }
  function effectiveBuyFeePct()  { var e = get(); return e.buySlippageEnabled  ? VOYA_FEE_PCT + Math.max(0, Number(e.buySlippagePct)  || 0) : 0; }
  function effectiveSellFeePct() { var e = get(); return e.sellSlippageEnabled ? VOYA_FEE_PCT + Math.max(0, Number(e.sellSlippagePct) || 0) : 0; }

  /** Custo de energia por ciclo de uma fábrica no nível dado */
  function energyCostPerCycle(symbol, level, energyByLevelMap) {
    var sym = String(symbol || '').toUpperCase();
    if (sym === 'EARTH' || sym === 'WATER' || sym === 'FIRE') return 0;
    var e = get();
    // Tenta lookup preciso por nível (energyByLevel da planilha)
    if (energyByLevelMap && energyByLevelMap[symbol]) {
      var lvData = energyByLevelMap[symbol][level] || energyByLevelMap[symbol][String(level)];
      if (lvData) {
        // powerPerCycle é custo flat por ciclo em unidades de Power
        var powerCost = Number(lvData.powerPerCycle) || 0;
        return powerCost * (Number(e.powerPricePer100k) || 0) / 100000;
      }
    }
    // Fallback: energyBySymbol fixo (valor agregado do data.js antigo)
    var fallbackCfg = (window.CW_DATA && window.CW_DATA.advanced && window.CW_DATA.advanced.energyBySymbol)
      ? (window.CW_DATA.advanced.energyBySymbol[symbol] || {})
      : {};
    return (Number(fallbackCfg.batteryPerCycle) || 0) * (Number(e.batteryCoinCost) || 0)
         + (Number(fallbackCfg.powerPerCycle)   || 0) * (Number(e.powerPricePer100k) || 0) / 100000;
  }

  /** Custo de energia por hora */
  function energyCostPerHour(symbol, level, durationSec, energyByLevelMap) {
    var sym = String(symbol || '').toUpperCase();
    if (sym === 'EARTH' || sym === 'WATER' || sym === 'FIRE') return 0;
    var sec = Number(durationSec) || 0;
    if (sec <= 0) return 0;
    return energyCostPerCycle(symbol, level, energyByLevelMap) * 3600 / sec;
  }

  var _listeners = [];
  function onChange(fn) { _listeners.push(fn); }

  window.CW_ECONOMY = {
    get: get,
    save: save,
    buyRate: buyRate,
    sellRate: sellRate,
    voyaFeeRate: voyaFeeRate,
    effectiveBuyFeePct: effectiveBuyFeePct,
    effectiveSellFeePct: effectiveSellFeePct,
    VOYA_FEE_PCT: VOYA_FEE_PCT,
    energyCostPerCycle: energyCostPerCycle,
    energyCostPerHour: energyCostPerHour,
    onChange: onChange,
    KEY: ECONOMY_KEY
  };
})();
