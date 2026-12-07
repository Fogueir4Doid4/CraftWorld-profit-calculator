(function () {
  'use strict';
  const FEATURES = ['power', 'matrix', 'masterpiece', 'upgrade'];
  const VERSION = '2.7';
  const DATA = window.CW_DATA || { resources: {}, recipes: {} };
  const RECIPES = DATA.recipes || {};
  const RESOURCES = DATA.resources || {};
  const BASE_RESOURCES = new Set(['EARTH', 'WATER', 'FIRE']);
  const RAWR_SYMBOL_ORDER = Object.keys(RESOURCES || {});
  const rawrOrderIndex = symbol => { const i = RAWR_SYMBOL_ORDER.indexOf(symbol); return i < 0 ? 9999 : i; };
  const rawrSymbolSort = (a, b) => rawrOrderIndex(a) - rawrOrderIndex(b) || String(a).localeCompare(String(b));
  // energyBySymbol still used as fallback in legacy paths
  const ENERGY_CONFIG = (DATA.advanced && DATA.advanced.energyBySymbol) || {};
  const MASTERPIECE = (DATA.advanced && DATA.advanced.masterpiece) || { tiers: [], resources: {} };

  const POWER_PLANTS = {
    AIRSTREAM: { kind: 'passive', label: 'Airstream', note: 'Turbina eólica — passiva, ciclo de 5 min', cycleMin: 5, input: null, maxOwned: 8, assetPrefix: 'Airstream', levels: [0,10,40,63,80,95,108,135,175,215,275,360,500,750,1150,1700] },
    SUNFORGE:  { kind: 'passive', label: 'Sunforge',  note: 'Painel solar — passivo, ciclo de 4 h', cycleMin: 240, input: null, maxOwned: 4, assetPrefix: 'Sunforge', levels: [0,7200,12480,24000,34560,48000,67200,100800,151200,226800,336000] },
    STEAMFORGE: { kind: 'active', label: 'Steamforge', note: 'Entrada de LAVA, ciclo de 5 min', cycleMin: 5, input: 'LAVA', inputAmount: 1, maxOwned: 4, assetPrefix: 'Steamforge', levels: [0,500,750,1000,1300,1750,2200,3075,4675,7175,10750] },
    REACTOR:   { kind: 'active', label: 'Reactor',   note: 'Entrada de HYDROGEN, ciclo de 1 h', cycleMin: 60, input: 'HYDROGEN', inputAmount: 1, maxOwned: 2, assetPrefix: 'Reactor', levels: [0,111000,240000,390000,600000,900000] }
  };
  const POWER_PACKS = [
    { key: 'pack25',  label: 'Pack de Power +25%',  pct: 0.25, crystalBase: 50,  note: '50 cristais × número da compra', tag: '+25%' },
    { key: 'pack100', label: 'Pack de Power +100%', pct: 1.00, crystalBase: 150, note: '150 cristais × número da compra', tag: '+100%' }
  ];
  const DEFAULT_CRYSTAL_SHOP_PACKS = [
    { key: 'crystalPack1', label: 'Pack 1', crystals: 80,    usd: 0.99 },
    { key: 'crystalPack2', label: 'Pack 2', crystals: 500,   usd: 4.99 },
    { key: 'crystalPack3', label: 'Pack 3', crystals: 1200,  usd: 9.99 },
    { key: 'crystalPack4', label: 'Pack 4', crystals: 2500,  usd: 19.99 },
    { key: 'crystalPack5', label: 'Pack 5', crystals: 6500,  usd: 49.99 },
    { key: 'crystalPack6', label: 'Pack 6', crystals: 14000, usd: 99.99 }
  ];
  const LS = {
    economy:     'craftworld.advanced.economy.v1',
    power:       'craftworld.advanced.power.v1',
    matrix:      'craftworld.advanced.matrix.v1',
    masterpiece: 'craftworld.advanced.masterpiece.v1',
    upgrade:     'craftworld.advanced.upgrade.v1'
  };

  const $ = id => document.getElementById(id);
  const q  = (sel, root=document) => root.querySelector(sel);
  const qa = (sel, root=document) => Array.from(root.querySelectorAll(sel));
  const esc = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
  const num = (v, d=0) => { const x = Number(v); return Number.isFinite(x) ? x : d; };
  const intNatural = (v, d=0) => Math.max(0, Math.floor(num(v, d)));
  const read  = (key, def={}) => { try { return JSON.parse(localStorage.getItem(key) || '') || def; } catch { return def; } };
  const write = (key, obj) => localStorage.setItem(key, JSON.stringify(obj));
  const price = symbol => num(window.CW_TEST_HOOKS?.state?.prices?.[symbol]?.tokenCoin, 0);
  const livePrice = symbol => { const value = price(symbol); return value > 0 ? value : null; };
  const coinUsd = () => num(window.CW_TEST_HOOKS?.state?.api?.coinUsd, 0);
  const fmt = (v, d=2) => { const x = Number(v); if(v == null || !Number.isFinite(x)) return '--'; if(x === 0) return '0'; const ax = Math.abs(x); const clean = s => String(s).replace(/\.0+(?=[A-Z]?$)/,'').replace(/(\.\d*?)0+([BMK]?)$/,'$1$2').replace(/\.([BMK])$/,'$1'); if(ax >= 1e9) return clean((x/1e9).toPrecision(3))+'B'; if(ax >= 1e6) return clean((x/1e6).toPrecision(3))+'M'; if(ax >= 1e3) return clean((x/1e3).toPrecision(3))+'K'; const digits = Math.max(0, 3 - Math.floor(Math.log10(ax)) - 1); return x.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:Math.min(8,digits)}); };
  const pctText = v => fmt(num(v,0)) + '%';
  const icon = symbol => '<span class="adv-token"><img src="./resource_icons/'+String(symbol).toLowerCase()+'.png" onerror="this.style.display=\'none\'" alt="'+esc(symbol)+'"><b>'+esc(symbol)+'</b></span>';

  // ── Economy delegates até shared CW_ECONOMY ──────────────────────────────────
  function economy()    { return window.CW_ECONOMY ? window.CW_ECONOMY.get()      : { batteryCoinCost:0, powerPricePer100k:0, buySlippagePct:0.5, sellSlippagePct:0.5, buySlippageEnabled:false, sellSlippageEnabled:false, voyaFeePct:2.5, feeSchemaVersion:2 }; }
  function buySlip()    { return window.CW_ECONOMY ? window.CW_ECONOMY.buyRate()  : 0; }
  function sellSlip()   { return window.CW_ECONOMY ? window.CW_ECONOMY.sellRate() : 0; }
  function saveEconomy(next) {
    if(window.CW_ECONOMY) window.CW_ECONOMY.save(next);
    window.CW_TEST_HOOKS?.renderGlobalEconomyPanel?.();
    window.CW_TEST_HOOKS?.render?.();
  }

  function recipeForLevel(symbol, level) {
    const list = RECIPES[symbol] || [];
    if(!list.length) return null;
    return list.find(r => Number(r.level) === Number(level)) || list[0];
  }
  function currentLevel(symbol) {
    const levels = window.CW_TEST_HOOKS?.state?.levels || {};
    const list = RECIPES[symbol] || [];
    return num(levels[symbol], list[0]?.level || 1);
  }

  // ── Energy costs via shared CW_ECONOMY ────────────────────────────────────────
  function energyCycleCost(symbol, levelOverride=null) {
    if(BASE_RESOURCES.has(symbol)) return 0;
    if(window.CW_ECONOMY) {
      const level = levelOverride ?? currentLevel(symbol);
      const ebl = DATA.advanced?.energyByLevel;
      return window.CW_ECONOMY.energyCostPerCycle(symbol, level, ebl);
    }
    // fallback
    const cfg = ENERGY_CONFIG[symbol] || {batteryPerCycle:0, powerPerCycle:0};
    const e = economy();
    return num(cfg.batteryPerCycle)*num(e.batteryCoinCost) + num(cfg.powerPerCycle)*num(e.powerPricePer100k)/100000;
  }
  function energyHourCost(symbol, effSec, levelOverride=null) {
    if(BASE_RESOURCES.has(symbol)) return 0;
    if(window.CW_ECONOMY) {
      const level = levelOverride ?? currentLevel(symbol);
      const ebl = DATA.advanced?.energyByLevel;
      return window.CW_ECONOMY.energyCostPerHour(symbol, level, effSec, ebl);
    }
    const s = num(effSec, 0);
    return s > 0 ? energyCycleCost(symbol, levelOverride) * 3600 / s : 0;
  }

  function masteryReduction(level) { return [0,2.0,2.9,3.3,3.7,4.2,4.4,4.6,4.8,5.0,5.2][Math.max(0,Math.min(10,Math.floor(num(level))))] || 0; }

  function prodModel(symbol, level=currentLevel(symbol), mastery=0, speed=1, opts={}) {
    const r = recipeForLevel(symbol, level); if(!r) return null;
    const out = num(r.output, 0);
    const sec = Math.max(1, num(r.seconds, 0) || 15) / Math.max(0.01, num(speed, 1));
    const priceFor = opts.strictPrices ? livePrice : price;
    const outPrice = priceFor(symbol);
    if(outPrice === null) return null;
    const revenue = outPrice * out * (1 - sellSlip());
    let input = 0;
    for(const i of (r.inputs || [])) {
      const inpPrice = priceFor(i.symbol);
      if(inpPrice === null) return null;
      input += inpPrice * num(i.amount) * (1 + buySlip());
    }
    input *= Math.max(0, 1 - masteryReduction(mastery)/100);
    const energy = energyCycleCost(symbol, level);
    const profitCycle = revenue - input - energy;
    return { symbol, level, out, sec, revenue, input, energy, profitCycle, profitHr: profitCycle*3600/sec, costUnit: out ? (input+energy)/out : 0, cyclesHr: 3600/sec };
  }

  // ── Upgrade Requirements uses DATA.advanced.upgradeCostByLevel ───────────────
  function upgradeRequirements(symbol, fromLevel, toLevel) {
    // A planilha/dados usam a chave 1 para o primeiro upgrade real: Lv 0 (sem máquina) → Lv 1.
    // Por isso, níveis exibidos na UI são convertidos para chave interna com +1.
    const dataFrom = intNatural(fromLevel, 0) + 1;
    const dataTo = intNatural(toLevel, dataFrom) + 1;
    // Delegate até main app if available, mantendo a conversão de nível da UI para o índice dos dados.
    if(window.CW_TEST_HOOKS?.upgradeRequirements) {
      return window.CW_TEST_HOOKS.upgradeRequirements(symbol, dataFrom, dataTo);
    }
    // Fallback local implementation
    const uc = DATA.advanced?.upgradeCostByLevel?.[symbol] || {};
    const result = { resources: {}, totalCoinCost: 0 };
    for(let key = dataFrom; key < dataTo; key++) {
      const entry = uc[key] || uc[String(key)];
      if(!entry) continue;
      const costSym = entry.costSymbol;
      const costAmt = Number(entry.costAmount) || 0;
      if(costSym && costAmt > 0) {
        result.resources[costSym] = (result.resources[costSym] || 0) + costAmt;
        const p = window.CW_TEST_HOOKS?.state?.prices?.[costSym]?.tokenCoin;
        if(p) result.totalCoinCost += costAmt * p;
      }
    }
    return result;
  }

  // ── CSS injection (single block) ─────────────────────────────────────────────
  function addCss() {
    if($('advancedCss')) return;
    const css = document.createElement('style');
    css.id = 'advancedCss';
    css.textContent = `
      .advanced-panel{background:linear-gradient(180deg,rgba(19,41,76,.94),rgba(10,26,54,.96));border:2px solid #2c79c4;border-radius:8px;box-shadow:var(--pixel-shadow,0 3px 0 #06101c);padding:14px;margin-bottom:14px}
      .advanced-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap;margin-bottom:12px}
      .advanced-head h2{margin:0;color:#fff;text-transform:uppercase;font-size:20px;font-family:"Arial Black","Trebuchet MS",Arial,sans-serif;text-shadow:2px 2px 0 #06111e}
      .advanced-head p{margin:5px 0 0;color:var(--muted,#6b7280);font-size:13px}
      .adv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px}
      .adv-grid-wide{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px}
      .adv-card{border:1px solid rgba(85,215,255,.32);background:rgba(5,17,37,.68);border-radius:8px;padding:11px;display:grid;gap:8px}
      .adv-card h3{margin:0;font-size:15px;color:#fff}
      .adv-card small,.adv-help{color:var(--muted,#6b7280);font-size:12px;line-height:1.35}
      .adv-row{display:flex;gap:8px;align-items:end;flex-wrap:wrap}
      .adv-row label{display:grid;gap:4px;color:#d7eaff;font-weight:800;font-size:12px}
      .adv-row input,.adv-row select,.adv-input{background:#101923;color:var(--text,#c8cdd8);border:1px solid #33445a;border-radius:8px;padding:7px 8px;min-width:82px}
      .adv-table-wrap{width:100%;overflow-x:auto;overflow-y:visible;border-top:1px solid rgba(85,215,255,.18);background:rgba(4,10,20,.65);border-radius:12px;scrollbar-color:#2c79c4 #0b203d;scrollbar-width:thin}
      .adv-table{width:100%;border-collapse:separate;border-spacing:0 5px;min-width:0;table-layout:fixed;padding:6px 8px 10px;background:transparent;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace)}
      .adv-table th,.adv-table td{padding:7px 6px;text-align:left;font-size:clamp(9px,.72vw,12px);white-space:normal;word-break:break-word;overflow-wrap:anywhere}
      .adv-table th{position:sticky;top:0;z-index:2;background:linear-gradient(180deg,#183858,#0b1e34);color:#bfeaff;text-transform:uppercase;font-size:10px;letter-spacing:.08em;border-top:1px solid rgba(98,214,255,.18);border-bottom:2px solid #2d6aa3}
      .adv-table td{background:linear-gradient(180deg,rgba(14,31,52,.96),rgba(8,18,33,.96));border-top:1px solid rgba(92,152,204,.18);border-bottom:1px solid rgba(0,0,0,.30);color:#d8eeff}
      .adv-table tbody tr:nth-child(even) td{background:linear-gradient(180deg,rgba(18,38,62,.96),rgba(10,22,38,.96))}
      .adv-table tbody tr:hover td{background:linear-gradient(180deg,rgba(31,74,111,.96),rgba(12,35,61,.96))}
      .adv-table tbody tr td:first-child{border-radius:8px 0 0 8px;border-left:1px solid rgba(92,152,204,.18)}
      .adv-table tbody tr td:last-child{border-radius:0 8px 8px 0;border-right:1px solid rgba(92,152,204,.18)}
      .adv-table th.right,.adv-table td.right{text-align:right}
      .adv-table th.center,.adv-table td.center{text-align:center}
      .adv-token{display:inline-flex;align-items:center;gap:6px}
      .adv-token img{width:22px;height:22px;object-fit:contain}
      .adv-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(125,211,252,.3);background:rgba(125,211,252,.08);color:#d8f6ff;border-radius:999px;padding:6px 9px;font-weight:850;font-size:12px}
      .adv-good{color:#22c55e;font-weight:900}
      .adv-bad{color:#ef4444;font-weight:900}
      .adv-warn{color:#facc15;font-weight:900}
      .adv-note{color:#6b7280;font-size:11px;line-height:1.35}
      .matrix-controls{min-width:64px}
      .matrix-cell{text-align:right;white-space:nowrap;font-weight:700;padding:0!important}
      .matrix-mastery-select{min-width:52px}
      .matrix-cell strong{display:block;width:100%;padding:4px 6px;border-radius:0;line-height:1.15;font-size:clamp(9px,.68vw,12px);font-weight:800;letter-spacing:-.01em}
      .matrix-panel{background:#0F0F23!important;border-color:#2D2B52!important;color:#F8FAFC}
      .matrix-panel .advanced-head{align-items:center;border-bottom:1px solid #2D2B52;padding-bottom:14px;margin-bottom:14px}
      .matrix-panel h2{font-family:var(--cw-font-title,"Arial Black","Trebuchet MS",Arial,sans-serif)!important;text-transform:uppercase!important;letter-spacing:.02em;color:#F8FAFC!important}
      .matrix-panel p{color:#9B97C7!important;max-width:720px}
      .matrix-toolbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid #2D2B52;background:#1A1830;border-radius:10px;padding:8px 10px}
      .matrix-toolbar-title{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:#9B97C7;margin-right:4px;font-weight:950}
      .matrix-toolbar label{display:flex;align-items:center;gap:8px;color:#F8FAFC;font-size:12px;font-weight:850}
      .matrix-toolbar input[type=number]{width:82px;background:#0F0F23!important;border:1px solid #2D2B52!important;color:#F8FAFC!important;border-radius:7px!important;padding:8px 10px!important;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,monospace);font-weight:900;text-align:right}
      .matrix-toolbar input[type=checkbox]{width:16px;height:16px;accent-color:#22C55E}
      .matrix-slippage-box{border:1px solid rgba(239,68,68,.45);background:rgba(239,68,68,.10);border-radius:8px;padding:6px 9px;color:#FCA5A5!important}
      .matrix-toolbar .tax-info-icon{width:16px;height:16px;font-size:10px;line-height:16px;}
      .matrix-table-wrap{border:1px solid #2D2B52;background:#1A1830;border-radius:12px;overflow-x:auto;overflow-y:visible;box-shadow:none;width:100%;scrollbar-color:#2D2B52 #0F0F23;scrollbar-width:thin}
      .matrix-table{width:100%!important;border-collapse:collapse!important;table-layout:auto;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);background:#1A1830!important;padding:0}
      .matrix-table th,.matrix-table td{height:36px;padding:3px 4px;text-align:center;font-size:clamp(8px,.62vw,11px);white-space:nowrap;border:1px solid rgba(45,43,82,.65)}
      .matrix-table tbody tr td{background:#0F0F23;border-color:rgba(45,43,82,.65)}
      .matrix-table thead th{position:sticky;top:0;z-index:2;background:#0F0F23!important;color:#9B97C7;border-top:1px solid #2D2B52;border-bottom:1px solid #2D2B52}
      .matrix-table tbody tr:hover td{box-shadow:inset 0 0 0 9999px rgba(45,43,82,.30)!important}
      .matrix-table tbody tr:hover td.matrix-cell strong{filter:brightness(1.12)}
      .matrix-caption{text-align:left!important;height:34px!important;color:#9B97C7!important;text-transform:uppercase;letter-spacing:.18em;font-size:10px!important}
      .matrix-col-level{position:sticky;left:0;z-index:3;width:48px!important;min-width:48px!important;background:#0F0F23!important;color:#9B97C7!important;text-align:center!important;border-left:1px solid #2D2B52!important}
      .matrix-token-head{width:auto!important;min-width:0!important}
      .matrix-token-head img{width:20px;height:20px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(1px 1px 0 #050512);display:block;margin:0 auto 2px}
      .matrix-token-head small{display:block;color:#F8FAFC;font-size:9px;overflow:hidden;text-overflow:ellipsis}
      .matrix-mastery-select{min-width:46px!important;width:46px!important;height:26px;background:#0F0F23!important;border:1px solid #2D2B52!important;border-radius:7px!important;color:#F8FAFC!important;padding:2px 4px!important;font-size:10px!important;font-weight:950}
      .matrix-mastery-select:disabled{opacity:.45;color:#4A4875!important;cursor:not-allowed}
      .matrix-cell{font-weight:950;text-align:right!important}
      .matrix-profit strong{min-width:0!important;justify-content:flex-end}
      .matrix-profit.pos strong{color:#C8FAD8;text-shadow:0 1px 0 rgba(0,0,0,.45)}
      .matrix-profit.neg strong{color:#FFE0E0;text-shadow:0 1px 0 rgba(0,0,0,.45)}
      .matrix-profit.zero strong{color:#6B67A0;text-shadow:none}
      .matrix-empty{color:#4A4875!important;text-align:center!important;background:#0F0F23!important}
      .matrix-note{margin-top:10px;color:#9B97C7;font-size:11px;line-height:1.35}
      .rawr-best-row td{background:rgba(34,197,94,.08)!important}
      .mp-cart{display:grid;gap:5px}
      .mp-cart-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid rgba(42,46,56,.6);background:rgba(10,20,38,.5);border-radius:6px;padding:6px 8px;color:#d8f6ff;font-size:12px}
      .power-pack-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
      .power-pack-card{position:relative;border:2px solid #0d111d;background:linear-gradient(180deg,#12c9f6,#0696bf 52%,#075d71);border-radius:8px;padding:12px;display:grid;gap:8px;box-shadow:0 4px 0 #050812,0 0 0 2px rgba(117,255,255,.25) inset;color:#eefcff;text-shadow:1px 1px 0 #06111e;min-height:168px}
      .power-pack-card.free{background:linear-gradient(180deg,#12a7bd,#087a70 52%,#0d5148)}
      .power-pack-card.selected::after{content:'✓';position:absolute;right:8px;top:5px;color:#58ff75;font-size:28px;text-shadow:2px 2px 0 #05120a}
      .power-pack-icon{width:62px;height:62px;border-radius:10px;border:3px solid #07101c;display:grid;place-items:center;background:radial-gradient(circle at 50% 34%,#6ef8ff,#086e8b 72%);font-size:20px;font-weight:950;margin:auto;box-shadow:0 3px 0 #050812}
      .power-pack-cost{display:inline-flex;align-items:center;justify-content:center;border-radius:5px;border:2px solid #07101c;background:#162236;padding:7px 9px;font-weight:950;color:#5dff7b;box-shadow:0 2px 0 #050812}
      .crystal-badge{display:inline-flex;align-items:center;gap:3px;color:#94ff78;font-weight:950}
      .rawr-power-shell{display:grid;grid-template-columns:minmax(240px,.8fr) minmax(260px,1fr);gap:12px}
      .rawr-pack-controls{display:grid;gap:10px}
      .rawr-stepper-row{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid rgba(125,211,252,.25);background:rgba(4,13,31,.52);border-radius:8px;padding:8px 10px;color:#d8f6ff;font-weight:950}
      .rawr-stepper{display:inline-flex;align-items:center;gap:7px}
      .rawr-stepper input{width:58px!important;text-align:center}
      .rawr-stepper button{min-width:34px;padding:7px 9px}
      .power-source-card{display:grid;grid-template-columns:86px 1fr;gap:12px;align-items:center}
      .power-source-card img{width:78px;height:78px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(2px 3px 0 #050812)}
      .power-entry-list{display:grid;gap:8px}
      .power-entry{border:1px solid rgba(125,211,252,.22);background:rgba(8,20,40,.62);border-radius:8px;padding:8px 10px;display:grid;gap:4px}
      .power-entry b{color:#fff;font-size:12px}
      .power-entry small{color:#6b7280;font-size:11px}
      .rawr-power-panel{background:#0d0d22!important;border-color:#2e2862!important;color:#e9e5ff}
      .rawr-intro{margin:8px 0 0;padding-left:20px;color:#817cc1;font-size:12px;line-height:1.45}
      .rawr-section{border-top:1px solid #28285a;padding-top:18px;margin-top:18px}
      .rawr-section-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap;margin-bottom:12px}
      .rawr-section-head h3,.rawr-table-title{margin:0;color:#b8a7ff;text-transform:uppercase;letter-spacing:.06em;font-size:15px;font-weight:950}
      .rawr-section-head p,.rawr-table-sub{margin:4px 0 0;color:#5d5797;font-size:12px}
      .rawr-two-col{display:grid;grid-template-columns:repeat(2,minmax(280px,1fr));gap:16px}
      .rawr-card{border:1px solid #302c65;background:#1a1832;border-radius:12px;padding:16px;display:grid;gap:14px}
      .rawr-card-title{display:flex;align-items:center;gap:12px}
      .rawr-card-title img{width:44px;height:44px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(2px 2px 0 #060611)}
      .rawr-card h3{margin:0;color:#fff;font-size:16px;text-shadow:2px 2px 0 #080816}
      .rawr-card label,.rawr-section-head label,.rawr-crystal-input{display:flex;align-items:center;gap:10px;color:#9b8ef0;font-size:12px}
      .rawr-card select,.rawr-card input,.rawr-section-head input,.rawr-crystal-input input,.rawr-pack-toolbar input{background:#0c0c20!important;border:1px solid #383275!important;color:#fff!important;border-radius:5px!important;padding:8px 10px!important;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:900}
      .rawr-card select{flex:1}
      .rawr-counter{display:flex;align-items:center;gap:12px;color:#a79cff;font-size:12px}
      .rawr-counter span{min-width:78px}
      .rawr-counter button,.rawr-boosts button{border:1px solid #383275;background:#11112b;color:#b8a7ff;border-radius:5px;min-width:30px;height:30px;padding:4px 8px;box-shadow:none}
      .rawr-counter input{width:56px!important;text-align:center}
      .rawr-counter small{color:#4f4a88}
      .rawr-card-bottom{border-top:1px solid #302c65;padding-top:14px;display:grid;gap:6px}
      .rawr-card-bottom small{color:#6971ad;font-size:11px}
      .rawr-card-bottom b{font-size:15px}
      .rawr-card-bottom b.blue{color:#5b9dff}
      .rawr-card-bottom b.orange{color:#ffa24a}
      .rawr-card-bottom b.red{color:#ff5f5f}
      .rawr-boosts{display:flex;gap:6px;flex-wrap:wrap}
      .rawr-boosts button.active{background:#3a318e;border-color:#7b6dff;color:#d8d0ff}
      .rawr-inline-label{display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#9b8ef0;font-size:12px}
      .rawr-free-boost{display:flex;align-items:center;gap:6px;color:#9b8ef0;font-size:12px}
      .rawr-input-activation{display:flex;align-items:center;gap:10px;color:#9b8ef0;font-size:12px}
      .rawr-summary-card{border:1px solid #302c65;background:#13112a;border-radius:12px;padding:14px;display:grid;gap:10px;margin-top:14px}
      .rawr-summary-card h4{margin:0;color:#7b6dff;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
      .rawr-summary-stats{display:grid;grid-template-columns:repeat(4,minmax(130px,1fr));gap:10px}
      .rawr-stat{border:1px solid #2a2662;background:#0e0c22;border-radius:8px;padding:10px;display:grid;gap:4px}
      .rawr-stat small{color:#5d5797;font-size:10px;text-transform:uppercase;letter-spacing:.04em}
      .rawr-stat strong{font-size:16px;color:#fff;line-height:1.2}
      .rawr-stat strong.green{color:#22c55e}
      .rawr-stat strong.blue{color:#5b9dff}
      .rawr-stat strong.orange{color:#ffa24a}
      .rawr-stat strong.red{color:#ff5f5f}
      .rawr-stat strong.purple{color:#bf96ff}
      .rawr-stat span{color:#6971ad;font-size:11px}
      .rawr-bar-row{display:grid;grid-template-columns:100px 1fr 90px;gap:10px;align-items:center;color:#9b8ef0;font-size:12px}
      .rawr-bar-track{height:8px;background:#1a1832;border-radius:999px;overflow:hidden}
      .rawr-bar-track i{display:block;height:100%;border-radius:999px;background:#5b9dff}
      .rawr-bar-track i.green{background:#22c55e}
      .rawr-bar-track i.orange{background:#ffa24a}
      .rawr-bar-track i.cyan{background:#22d3ee}
      .rawr-bar-track i.purple{background:#bf96ff}
      .rawr-bar-row b{text-align:right;color:#d8d0ff;font-size:12px}
      .rawr-compare-label{display:flex;align-items:center;gap:14px;margin:18px 0 -6px}
      .rawr-compare-label span{color:#5d5797;font-size:12px;text-transform:uppercase;letter-spacing:.06em;flex:0 0 auto}
      .rawr-compare-label::before,.rawr-compare-label::after{content:"";flex:1;height:1px;background:#28285a}
      .rawr-pack-toolbar{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start;margin-bottom:12px}
      .rawr-cost-table .adv-table{min-width:0}
      .rawr-crystal-panel{border:1px solid #302c65;background:#13112a;border-radius:12px;padding:14px;margin:12px 0;display:grid;gap:12px}
      .rawr-crystal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
      .rawr-crystal-head h4{margin:0;color:#7b6dff;font-size:13px;text-transform:uppercase;letter-spacing:.05em}
      .rawr-crystal-head p{margin:3px 0 0;color:#6971ad;font-size:11px;max-width:720px;line-height:1.35}
      .rawr-crystal-grid{display:grid;grid-template-columns:repeat(3,minmax(150px,1fr));gap:10px}
      .rawr-crystal-table .adv-table{min-width:0}
      .rawr-crystal-controls{display:flex;align-items:center;gap:12px;flex-wrap:wrap;border:1px solid rgba(85,215,255,.18);background:rgba(4,10,20,.50);border-radius:10px;padding:9px 10px}
      .rawr-crystal-controls label{display:flex;align-items:center;gap:8px;color:#d8eeff;font-size:12px;font-weight:850}
      .rawr-crystal-controls select,.rawr-crystal-controls input{background:#0b1b2d!important;border:1px solid #386b9c!important;color:#e6f7ff!important;border-radius:7px!important;padding:7px 9px!important;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,monospace);font-weight:900}
      .rawr-crystal-table input[type=number],.rawr-crystal-table input[type=text]{width:92px;background:#0b1b2d!important;border:1px solid #386b9c!important;color:#e6f7ff!important;border-radius:7px!important;padding:6px 8px!important;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,monospace);font-weight:900}
      .rawr-crystal-table input[type=text]{width:110px}
      .rawr-crystal-table input[type=radio]{accent-color:#49dd72}
      .rawr-rate-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(73,221,114,.35);background:rgba(73,221,114,.10);color:#bfffd0;border-radius:999px;padding:6px 9px;font-size:12px;font-weight:950}
      .plant-card{cursor:default}
      .compare-head{margin-bottom:12px}
      .rawr-power-shell{display:grid;grid-template-columns:minmax(240px,.8fr) minmax(260px,1fr);gap:12px}
      .upgrade-panel{background:radial-gradient(circle at 18% 4%,rgba(73,221,114,.12),transparent 34%),linear-gradient(180deg,rgba(9,13,24,.98),rgba(12,20,36,.96));border-color:#49dd72;box-shadow:0 3px 0 #05120a,0 0 0 2px rgba(73,221,114,.12),0 22px 50px rgba(0,0,0,.52)}
      .upgrade-head{border-bottom:1px solid rgba(73,221,114,.24);padding-bottom:12px;margin-bottom:14px}
      .up-eyebrow{display:inline-flex;align-items:center;width:max-content;border:1px solid rgba(250,204,21,.45);background:rgba(250,204,21,.10);color:#fde68a;border-radius:999px;padding:5px 8px;margin-bottom:6px;font-size:10px;font-weight:950;letter-spacing:.14em;text-transform:uppercase}
      .upgrade-hero{display:grid;grid-template-columns:minmax(230px,.75fr) minmax(320px,1.25fr);gap:12px;align-items:stretch}
      .upgrade-machine-card{position:relative;overflow:hidden;border:1px solid rgba(73,221,114,.36);background:linear-gradient(180deg,rgba(11,35,29,.92),rgba(4,14,26,.92));border-radius:14px;padding:14px;display:grid;grid-template-columns:126px 1fr;gap:14px;align-items:center;min-height:176px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.03)}
      .upgrade-machine-card::after{content:"";position:absolute;right:-50px;top:-50px;width:150px;height:150px;border-radius:999px;background:rgba(73,221,114,.14);filter:blur(3px)}
      .up-factory-glow{position:relative;width:118px;height:118px;border-radius:18px;display:grid;place-items:center;background:radial-gradient(circle at 50% 38%,rgba(106,255,152,.38),rgba(11,39,28,.65) 54%,rgba(3,12,22,.92));border:2px solid rgba(110,255,151,.30);box-shadow:0 0 24px rgba(73,221,114,.16),0 5px 0 #06111e;z-index:1}
      .up-factory-glow img{max-width:106px;max-height:106px;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 8px 6px rgba(0,0,0,.35))}
      .up-factory-glow img.fallback{max-width:62px;max-height:62px;image-rendering:pixelated}
      .upgrade-machine-card h3{margin:0;color:#fff;font-size:26px;text-transform:uppercase;text-shadow:2px 2px 0 #06111e}
      .up-factory-meta{display:flex;gap:7px;flex-wrap:wrap;margin-top:8px}
      .up-factory-meta span{border:1px solid rgba(125,211,252,.28);background:rgba(125,211,252,.08);color:#d8f6ff;border-radius:999px;padding:5px 8px;font-size:11px;font-weight:900;text-transform:capitalize}
      .upgrade-form{background:linear-gradient(180deg,rgba(22,31,45,.96),rgba(11,19,31,.96));border-color:rgba(125,211,252,.28)}
      .upgrade-form .adv-row{align-items:end}
      .upgrade-form select{min-width:132px;background:#0b1322!important;border:1px solid #386b9c!important;color:#e6f7ff!important;border-radius:8px!important;padding:8px 10px!important;font-weight:950}
      .up-quick-targets{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:6px;color:#9ab1c8;font-size:12px;font-weight:850}
      .up-breakdown-card,.up-level-card{margin-top:12px;border:1px solid rgba(73,221,114,.30);background:rgba(4,10,20,.70);border-radius:14px;padding:12px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.025)}
      .up-breakdown-head,.up-level-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px}
      .up-breakdown-head h3,.up-level-head h3{margin:0;color:#7dff9f;text-transform:uppercase;font-size:15px;letter-spacing:.04em;text-shadow:1px 1px 0 #04100a}
      .up-breakdown-head p{margin:3px 0 0;color:#b7cadc;font-size:12px}
      .up-total{display:grid;gap:1px;justify-items:end;border:1px solid rgba(250,204,21,.36);background:rgba(250,204,21,.10);border-radius:12px;padding:8px 12px;color:#fde68a}
      .up-total small{text-transform:uppercase;font-weight:950;font-size:10px;letter-spacing:.08em;color:#fef3c7}
      .up-total strong{font-size:18px;color:#fff;text-shadow:1px 1px 0 #06111e}
      .up-total span{font-size:11px;color:#fde68a;font-weight:850}
      .up-stat-grid{display:grid;grid-template-columns:1fr 1fr repeat(2,minmax(125px,.45fr));gap:8px;margin-bottom:10px}
      .up-stat-grid>div{display:flex;gap:8px;flex-wrap:wrap;align-content:start;border:1px solid rgba(85,215,255,.18);background:rgba(12,27,48,.56);border-radius:10px;padding:9px}
      .up-mini-stat{display:grid;gap:2px;min-width:86px}
      .up-mini-stat small{color:#9ab1c8;font-size:10px;text-transform:uppercase;font-weight:950;letter-spacing:.05em}
      .up-mini-stat b{color:#e9f8ff;font-size:12px;line-height:1.25}
      .up-mini-stat.accent{align-content:center;border-color:rgba(73,221,114,.25);background:rgba(73,221,114,.08)}
      .up-total-table{margin-top:8px}
      .up-total-table tfoot td{background:linear-gradient(180deg,rgba(58,43,8,.92),rgba(32,23,6,.92));color:#fde68a;border-top:1px solid rgba(250,204,21,.45);font-weight:950}
      .up-step-list{display:grid;gap:8px}
      .up-step{border:1px solid rgba(85,215,255,.20);background:rgba(12,24,42,.72);border-radius:12px;overflow:hidden}
      .up-step summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;cursor:pointer;color:#e6f7ff;font-weight:950;list-style:none;background:linear-gradient(180deg,rgba(17,41,68,.95),rgba(9,22,40,.95))}
      .up-step summary::-webkit-details-marker{display:none}
      .up-step summary span::before{content:"▼";display:inline-block;margin-right:8px;color:#7dd3fc;transition:transform .15s ease}
      .up-step:not([open]) summary span::before{transform:rotate(-90deg)}
      .up-step summary b{color:#7dff9f;font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,monospace)}
      .up-step-body{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:10px 12px;border-top:1px solid rgba(85,215,255,.14)}
      .up-step-body h4{margin:0 0 6px;color:#bfeaff;font-size:11px;text-transform:uppercase;letter-spacing:.08em}
      .up-chip-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .up-chip-row.muted{opacity:.84}
      .up-resource-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(125,211,252,.24);background:rgba(8,19,35,.78);border-radius:999px;padding:5px 8px;color:#e6f7ff;font-size:11px;font-weight:900}
      .up-resource-chip .adv-token img{width:18px;height:18px}
      .up-resource-chip .adv-token b{font-size:10px;color:#cfefff}
      .up-resource-chip strong{font-family:var(--cw-font-num,ui-monospace,SFMono-Regular,Menlo,monospace);color:#fff}
      .up-resource-chip small{color:#9ab1c8;font-weight:800}
      .up-warning{border:1px solid rgba(250,204,21,.42);background:rgba(250,204,21,.10);color:#fde68a;border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:12px;font-weight:850}
      .up-disclaimer{margin-top:12px;border:1px solid rgba(250,204,21,.40);background:rgba(250,204,21,.10);color:#fde68a;border-radius:999px;padding:8px 12px;text-align:center;font-size:11px;font-weight:850}
      @media(max-width:900px){.rawr-two-col,.rawr-pack-toolbar,.rawr-crystal-grid,.upgrade-hero,.up-step-body{grid-template-columns:1fr}.rawr-summary-stats{grid-template-columns:repeat(2,minmax(130px,1fr))}.rawr-bar-row{grid-template-columns:82px 1fr 82px}.rawr-card label{display:grid}.rawr-power-shell{grid-template-columns:1fr}.up-stat-grid{grid-template-columns:repeat(2,minmax(140px,1fr))}}
      @media(max-width:760px){.power-source-card{grid-template-columns:64px 1fr}.power-source-card img{width:58px;height:58px}.upgrade-machine-card{grid-template-columns:1fr;text-align:center;justify-items:center}.up-total{justify-items:start}.up-stat-grid{grid-template-columns:1fr}.up-disclaimer{border-radius:12px}}
    `;
    document.head.appendChild(css);
  }

  function injectNav() {
    addCss();
    const nav = q('.app-nav'); const mainContainer = q('.container');
    if(!nav || !mainContainer || $('tab-power')) return;
    const labels = { power: 'Calculadora de Power', matrix: 'Matriz de Fábricas', masterpiece: 'Obra-prima', upgrade: 'Upgrade' };
    for(const f of FEATURES) {
      const b = document.createElement('button');
      b.className = 'nav-btn'; b.type = 'button'; b.dataset.tab = f;
      b.setAttribute('aria-pressed', 'false');
      b.textContent = labels[f]; b.onclick = () => activate(f);
      nav.appendChild(b);
    }
    let anchor = $('tab-tables');
    for(const f of FEATURES) {
      const m = document.createElement('main');
      m.id = 'tab-'+f; m.className = 'tab-panel'; m.dataset.tabPanel = f;
      m.innerHTML = '<section class="advanced-panel"><div class="advanced-head"><div><h2>'+labels[f]+'</h2><p>Carregando...</p></div><span class="adv-pill">Beta '+VERSION+'</span></div></section>';
      anchor.parentNode.insertBefore(m, anchor.nextSibling);
      anchor = m;
    }
    renderAll();
  }

  function activate(tab) {
    if(window.CW_ACTIVATE) { window.CW_ACTIVATE(tab); return; }
    // Fallback if CW_ACTIVATE not yet ready
    qa('.nav-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    qa('.tab-panel[data-tab-panel]').forEach(p => p.classList.toggle('active', p.dataset.tabPanel === tab));
    localStorage.setItem('craftworld.local.activeTab.v1', tab);
    renderAll();
  }

  function plantLevelOptions(plant, selected=0) { const p = POWER_PLANTS[plant]; return (p?.levels||[0]).map((v,i) => '<option value="'+i+'" '+(Number(selected)===i?'selected':'')+'>'+(i?'Nível '+i+' — '+fmt(v,0)+' Power / ciclo':'Não possui')+'</option>').join(''); }
  function plantAsset(key) { return "./power_assets/" + POWER_PLANTS[key].assetPrefix.toLowerCase() + ".png"; }
  function crystalBadge(amount) { return '<span class="crystal-badge">💧 '+fmt(amount,0)+'</span>'; }
  function packStepper(key, value, label) { return '<div class="rawr-stepper-row"><span>'+esc(label)+'</span><div class="rawr-stepper"><button type="button" data-pack-step="'+key+'" data-delta="-1">−</button><input id="'+key+'" type="number" min="0" step="1" value="'+esc(value)+'"><button type="button" data-pack-step="'+key+'" data-delta="1">+</button></div></div>'; }
  function defaultPowerState() { return { airstreamLevel:0, airstreamCount:0, sunforgeLevel:0, sunforgeCount:0, steamLevel:0, steamUses:0, steamBoost:1, steamInput:0.7543, steamFreeBoost:0, reactorLevel:0, reactorUses:0, reactorBoost:1, reactorInput:0.1241, reactorFreeBoost:0, maxCapacity:8450000, crystalCoin:26.08, crystalCoinMode:'auto', crystalPackSelected:'best', crystalShopPacks:DEFAULT_CRYSTAL_SHOP_PACKS, pack25:0, pack100:0, entries:null, draftInput:1 }; }
  function clampLevel(plant, level) { const p = POWER_PLANTS[plant]; return Math.max(0, Math.min((p?.levels||[0]).length-1, Math.floor(num(level,0)))); }
  function migratePowerState(raw) {
    const st = {...defaultPowerState(), ...raw};
    st.maxCapacity = intNatural(st.maxCapacity, 8450000);
    st.crystalCoin = num(st.crystalCoin, 26.08);
    st.crystalCoinMode = st.crystalCoinMode === 'manual' ? 'manual' : 'auto';
    st.crystalPackSelected = st.crystalPackSelected || 'best';
    st.crystalShopPacks = normalizeCrystalPacks(st.crystalShopPacks);
    st.pack25 = intNatural(st.pack25, 0);
    st.pack100 = intNatural(st.pack100, 0);
    st.airstreamLevel = clampLevel('AIRSTREAM', st.airstreamLevel ?? st.airstream ?? 0);
    st.sunforgeLevel  = clampLevel('SUNFORGE',  st.sunforgeLevel  ?? st.sunforge  ?? 0);
    st.steamLevel     = clampLevel('STEAMFORGE', st.steamLevel     ?? st.steamforge ?? 0);
    st.reactorLevel   = clampLevel('REACTOR',    st.reactorLevel   ?? st.reactor   ?? 0);
    st.airstreamCount = Math.min(POWER_PLANTS.AIRSTREAM.maxOwned, intNatural(st.airstreamCount, 0));
    st.sunforgeCount  = Math.min(POWER_PLANTS.SUNFORGE.maxOwned,  intNatural(st.sunforgeCount,  0));
    st.steamUses    = intNatural(st.steamUses   ?? st.steamHours,   0);
    st.reactorUses  = intNatural(st.reactorUses ?? st.reactorHours, 0);
    st.steamBoost   = [1,2,5,10].includes(num(st.steamBoost,1))   ? num(st.steamBoost,1)   : 1;
    st.reactorBoost = [1,2,5,10].includes(num(st.reactorBoost,1)) ? num(st.reactorBoost,1) : 1;
    st.steamInput   = Math.max(0, num(st.steamInput   ?? st.draftInput, 0.7543));
    st.reactorInput = Math.max(0, num(st.reactorInput, 0.1241));
    st.steamFreeBoost   = intNatural(st.steamFreeBoost,   0) ? 1 : 0;
    st.reactorFreeBoost = intNatural(st.reactorFreeBoost, 0) ? 1 : 0;
    if(Array.isArray(raw?.entries) && raw.entries.length) {
      for(const e of raw.entries) {
        const plant = e.plant;
        if(plant==='AIRSTREAM') { st.airstreamLevel = clampLevel('AIRSTREAM',e.level); st.airstreamCount = Math.min(POWER_PLANTS.AIRSTREAM.maxOwned, intNatural(st.airstreamCount,0)+intNatural(e.qty,1)); }
        if(plant==='SUNFORGE')  { st.sunforgeLevel  = clampLevel('SUNFORGE', e.level); st.sunforgeCount  = Math.min(POWER_PLANTS.SUNFORGE.maxOwned,  intNatural(st.sunforgeCount, 0)+intNatural(e.qty,1)); }
        if(plant==='STEAMFORGE'){ st.steamLevel  = clampLevel('STEAMFORGE',e.level); st.steamUses   = Math.max(st.steamUses,   Math.ceil(num(e.hours,0))); st.steamBoost   = num(e.boost,1)||1; st.steamInput   = num(e.inputAmount, st.steamInput); }
        if(plant==='REACTOR')   { st.reactorLevel = clampLevel('REACTOR',   e.level); st.reactorUses = Math.max(st.reactorUses, Math.ceil(num(e.hours,0))); st.reactorBoost = num(e.boost,1)||1; st.reactorInput = num(e.inputAmount, st.reactorInput); }
      }
    }
    st.entries = [];
    return st;
  }
  function powerState() { const raw = read(LS.power,{}); const st = migratePowerState(raw); if(Array.isArray(raw?.entries) && raw.entries.length) write(LS.power, st); return st; }
  function passiveStats(st, plant) { const p = POWER_PLANTS[plant]; const key = plant.toLowerCase(); const level = clampLevel(plant, st[key+'Level']); const count = Math.min(p.maxOwned||99, intNatural(st[key+'Count'],0)); if(level<=0||count<=0) return {plant,level,count,cyclesDay:0,powerDay:0,powerHour:0,powerCycle:0}; const cyclesDay = 1440/p.cycleMin*count; const powerCycle = num(p.levels[level],0); const powerDay = powerCycle*cyclesDay; return {plant,level,count,cyclesDay,powerCycle,powerDay,powerHour:powerDay/24}; }
  function activeStats(st, plant) { const p = POWER_PLANTS[plant]; const stem = plant==='STEAMFORGE'?'steam':'reactor'; const level = clampLevel(plant, st[stem+'Level']); const uses = intNatural(st[stem+'Uses'],0); const boost = [1,2,5,10].includes(num(st[stem+'Boost'],1)) ? num(st[stem+'Boost'],1) : 1; const inputAmount = Math.max(0,num(st[stem+'Input'],p.inputAmount||0)); const freeBoost = intNatural(st[stem+'FreeBoost'],0)?1:0; if(level<=0||uses<=0) return {plant,level,uses,boost,inputAmount,freeBoost,cyclesActivation:0,powerActivation:0,powerDay:0,costActivation:0,costDay:0}; const cyclesActivation=60/p.cycleMin; const powerActivation=num(p.levels[level],0)*cyclesActivation*boost; const inputPrice = livePrice(p.input); const costActivation = inputAmount > 0 && inputPrice === null ? null : inputAmount * (inputPrice ?? 0) * (1 + buySlip()); return {plant,level,uses,boost,inputAmount,freeBoost,cyclesActivation,powerActivation,powerDay:powerActivation*uses,costActivation,costDay:costActivation === null ? null : costActivation * uses,input:p.input}; }
  function packPowerEach(st, pack) { return Math.max(0,intNatural(st.maxCapacity,0))*pack.pct; }
  function packCrystalCost(pack, index) { return pack.crystalBase*index; }
  function normalizeCrystalPacks(packs) {
    const source = Array.isArray(packs) && packs.length ? packs : DEFAULT_CRYSTAL_SHOP_PACKS;
    return source.slice(0, 8).map((p, i) => ({
      key: String(p.key || ('crystalPack'+(i+1))),
      label: String(p.label || ('Pack '+(i+1))).slice(0, 32),
      crystals: Math.max(0, intNatural(p.crystals, DEFAULT_CRYSTAL_SHOP_PACKS[i]?.crystals || 0)),
      usd: Math.max(0, num(p.usd, DEFAULT_CRYSTAL_SHOP_PACKS[i]?.usd || 0))
    }));
  }
  function crystalPackQuote(pack) {
    const usd = Math.max(0, num(pack.usd, 0));
    const crystals = Math.max(0, intNatural(pack.crystals, 0));
    const cu = coinUsd();
    if(!(usd > 0 && crystals > 0 && cu > 0)) return null;
    const coinTotal = usd / cu;
    return { ...pack, usd, crystals, coinTotal, coinPerCrystal: coinTotal / crystals, usdPerCrystal: usd / crystals };
  }
  function crystalPricing(st) {
    const packs = normalizeCrystalPacks(st.crystalShopPacks);
    const quotes = packs.map(crystalPackQuote).filter(Boolean);
    const best = quotes.slice().sort((a,b) => a.coinPerCrystal - b.coinPerCrystal)[0] || null;
    const selected = st.crystalPackSelected && st.crystalPackSelected !== 'best' ? quotes.find(q => q.key === st.crystalPackSelected) : best;
    const manual = num(st.crystalCoin, 26.08);
    const effective = st.crystalCoinMode === 'manual' ? manual : (selected?.coinPerCrystal || manual);
    return { packs, quotes, best, selected, manual, effective, coinUsd: coinUsd() };
  }
  function crystalCoinEffective(st) { return crystalPricing(st).effective; }
  function crystalSourceText(st) {
    const cp = crystalPricing(st);
    if(st.crystalCoinMode === 'manual') return 'manual';
    if(!cp.selected) return 'fallback manual';
    return (st.crystalPackSelected === 'best' ? 'melhor pacote: ' : '') + cp.selected.label;
  }
  function crystalShopTable(st) {
    const cp = crystalPricing(st);
    const chosen = st.crystalPackSelected || 'best';
    const bestKey = cp.best?.key || '';
    const rows = cp.packs.map((p, i) => {
      const q = crystalPackQuote(p);
      const isBest = p.key === bestKey;
      return '<tr class="'+(isBest?'rawr-best-row':'')+'" data-crystal-row="'+i+'"><td class="center"><input type="radio" name="crystalPackChoice" value="'+esc(p.key)+'" '+(chosen===p.key?'checked':'')+'></td><td><input data-crystal-label type="text" value="'+esc(p.label)+'"></td><td class="right"><input data-crystal-amount type="number" min="0" step="1" value="'+esc(p.crystals)+'"></td><td class="right"><input data-crystal-usd type="number" min="0" step="0.01" value="'+esc(p.usd)+'"></td><td class="right">'+(q?fmt(q.coinTotal,4):'--')+'</td><td class="right '+(isBest?'adv-good':'')+'">'+(q?fmt(q.coinPerCrystal,6):'--')+'</td></tr>';
    }).join('');
    return '<div class="adv-table-wrap rawr-crystal-table"><table class="adv-table"><thead><tr><th class="center"><label title="Escolher automaticamente o menor COIN/crystal"><input type="radio" name="crystalPackChoice" value="best" '+(chosen==='best'?'checked':'')+'> Auto</label></th><th>Pacote</th><th class="right">Cristais</th><th class="right">USD</th><th class="right">COIN total</th><th class="right">COIN / crystal</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  }
  function packDailyStats(st) { const cap=Math.max(0,intNatural(st.maxCapacity,0)); const n25=intNatural(st.pack25,0),n100=intNatural(st.pack100,0); const p25=cap*.25*n25,p100=cap*n100; const crystals = 25 * n25 * (n25 + 1) + 75 * n100 * (n100 + 1); const crystalCoin=crystalCoinEffective(st); return {p25,p100,powerDay:p25+p100,crystals,crystalCoin,cost:crystals*crystalCoin}; }
  function ratioBar(label,value,total,kind='green',suffix=' / dia') { const pct=total>0?Math.max(0,Math.min(100,value/total*100)):0; return '<div class="rawr-bar-row"><span>'+esc(label)+'</span><div class="rawr-bar-track"><i class="'+esc(kind)+'" style="width:'+pct.toFixed(2)+'%"></i></div><b>'+fmt(value,1)+esc(suffix)+'</b></div>'; }
  function statTile(label,value,unit,cls='') { return '<div class="rawr-stat"><small>'+esc(label)+'</small><strong class="'+esc(cls)+'">'+esc(value)+'</strong><span>'+esc(unit)+'</span></div>'; }
  function powerCounter(id,value,max,label) { const limit=max?'<small>/ '+max+' máx.</small>':''; return '<div class="rawr-counter"><span>'+esc(label)+'</span><button type="button" data-power-step="'+id+'" data-delta="-1">−</button><input id="'+id+'" type="number" min="0" '+(max?'max="'+max+'"':'')+' step="1" value="'+esc(value)+'"><button type="button" data-power-step="'+id+'" data-delta="1">+</button>'+limit+'</div>'; }
  function boostButtons(id,value) { return '<div class="rawr-boosts" data-boost-group="'+id+'">'+[1,2,5,10].map(v=>'<button type="button" class="'+(num(value,1)===v?'active':'')+'" data-boost-target="'+id+'" data-boost-value="'+v+'">'+(v===1?'Sem boost':'×'+v+(v>=5?' 💧':''))+'</button>').join('')+'</div>'; }
  function passiveCard(st,plant) { const p=POWER_PLANTS[plant],key=plant.toLowerCase(),stats=passiveStats(st,plant); return '<div class="rawr-card plant-card"><div class="rawr-card-title"><img src="'+esc(plantAsset(plant))+'" alt=""><div><h3>'+esc(p.label.toUpperCase())+'</h3><small>'+esc(p.note)+'</small></div></div><label>Nível<select id="'+key+'Level">'+plantLevelOptions(plant,stats.level)+'</select></label>'+powerCounter(key+'Count',stats.count,p.maxOwned,'Quantidade')+'<div class="rawr-card-bottom"><small>Power por hora</small><b class="blue">'+fmt(stats.powerHour,1)+'</b></div></div>'; }
  function activeCard(st,plant) { const p=POWER_PLANTS[plant],stem=plant==='STEAMFORGE'?'steam':'reactor',stats=activeStats(st,plant); return '<div class="rawr-card plant-card active-plant"><div class="rawr-card-title"><img src="'+esc(plantAsset(plant))+'" alt=""><div><h3>'+esc(p.label.toUpperCase())+'</h3><small>'+esc(p.note)+'</small></div></div><label>Nível<select id="'+stem+'Level">'+plantLevelOptions(plant,stats.level)+'</select></label>'+powerCounter(stem+'Uses',stats.uses,null,'Uso / dia')+'<div class="rawr-inline-label"><span>Boost</span>'+boostButtons(stem+'Boost',stats.boost)+'<label class="rawr-free-boost"><input id="'+stem+'FreeBoost" type="checkbox" '+(stats.freeBoost?'checked':'')+'> Boost grátis</label></div><label class="rawr-input-activation">'+esc(p.input)+' / ativação<input id="'+stem+'Input" type="number" min="0" step="0.0001" value="'+esc(stats.inputAmount)+'"></label><div class="rawr-card-bottom"><small>Power por ativação</small><b class="blue">'+fmt(stats.powerActivation,1)+'</b><small>por ativação</small><b class="orange">'+fmt(stats.inputAmount,4)+' '+esc(p.input)+' = '+fmt(stats.costActivation)+' COIN</b><small>Total / dia</small><b class="red">'+fmt(stats.costDay)+' COIN</b></div></div>'; }

  function renderPower() {
    if(!FEATURES.includes('power') || !$('tab-power')) return;
    const st = powerState();
    const air = passiveStats(st,'AIRSTREAM'), sun = passiveStats(st,'SUNFORGE');
    const steam = activeStats(st,'STEAMFORGE'), reactor = activeStats(st,'REACTOR');
    const passivePower = air.powerDay+sun.powerDay;
    const passiveHour = passivePower/24;
    const activePower = steam.powerDay+reactor.powerDay;
    const activeCost = steam.costDay+reactor.costDay;
    const activeTotal = activePower+passivePower;
    const activeCpp = activeTotal>0?activeCost/activeTotal*100000:0;
    const pack = packDailyStats(st);
    const crystal = crystalPricing(st);
    const crystalCoinUsed = crystal.effective;
    const packTotal = pack.powerDay+passivePower;
    const packCpp = packTotal>0?pack.cost/packTotal*100000:0;
    const passiveHtml = '<section class="rawr-section"><div class="rawr-section-head"><div><h3>Produção passiva</h3><p>Power grátis — sem custo de operação.</p></div></div><div class="rawr-two-col">'+passiveCard(st,'AIRSTREAM')+passiveCard(st,'SUNFORGE')+'</div><div class="rawr-summary-card"><h4>Output grátis</h4>'+ratioBar('AIRSTREAM',air.powerHour,Math.max(air.powerHour,sun.powerHour),'green',' / h')+ratioBar('SUNFORGE',sun.powerHour,Math.max(air.powerHour,sun.powerHour),'green',' / h')+'<div class="rawr-summary-stats">'+statTile('Power grátis / h',fmt(passiveHour,1),'power','green')+statTile('Power grátis / dia',fmt(passivePower,1),'power','green')+'</div></div></section>';
    const plantTotalForBars = Math.max(steam.powerDay,reactor.powerDay,passivePower,1);
    const activeHtml = '<section class="rawr-section"><div class="rawr-section-head"><div><h3>Plantas de Power</h3><p>Custo por 100k Power via plantas de recursos.</p></div></div><div class="rawr-two-col">'+activeCard(st,'STEAMFORGE')+activeCard(st,'REACTOR')+'</div><div class="rawr-summary-card"><h4>Resumo — diário</h4>'+ratioBar('STEAMFORGE',steam.powerDay,plantTotalForBars,'orange')+ratioBar('REACTOR',reactor.powerDay,plantTotalForBars,'orange')+ratioBar('Passivo (grátis)',passivePower,plantTotalForBars,'green')+'<div class="rawr-summary-stats">'+statTile('Power total / dia',fmt(activeTotal,1),'kW','blue')+statTile('Custo de recursos / dia',fmt(activeCost),'COIN','orange')+statTile('COIN efetivo / 100k Power',fmt(activeCpp),'COIN',activeCost?'red':'green')+statTile('Power grátis',fmt(activeTotal?passivePower/activeTotal*100:0,1),'% do total diário','green')+'</div></div></section>';
    const packMax = Math.max(pack.p25,pack.p100,passivePower,1);
    const crystalPanel = '<div class="rawr-crystal-panel"><div class="rawr-crystal-head"><div><h4>Preço dos cristais → COIN</h4><p>Digite os cristais e o preço em USD dos pacotes da imagem. O app converte USD para COIN usando o COIN/USD atual e usa o menor COIN/crystal para ordenar o menor COIN / 100k Power.</p></div><span class="rawr-rate-pill">'+fmt(crystalCoinUsed,6)+' COIN / 💧 · '+esc(crystalSourceText(st))+'</span></div><div class="rawr-crystal-grid">'+statTile('COIN/USD atual',crystal.coinUsd?fmt(crystal.coinUsd,6):'--','USD por COIN','blue')+statTile('COIN / crystal usado',fmt(crystalCoinUsed,6),'COIN','purple')+statTile('Modo',st.crystalCoinMode==='manual'?'Manual':'Auto melhor pacote',crystal.selected?crystal.selected.label:'fallback manual','green')+'</div><div class="rawr-crystal-controls"><label>Modo<select id="crystalCoinMode"><option value="auto" '+(st.crystalCoinMode!=='manual'?'selected':'')+'>Auto: menor COIN/crystal</option><option value="manual" '+(st.crystalCoinMode==='manual'?'selected':'')+'>Manual</option></select></label><label class="rawr-crystal-input">Fallback / manual COIN por crystal<input id="crystalCoin" type="number" min="0" step="0.000001" value="'+esc(st.crystalCoin)+'"></label></div>'+crystalShopTable(st)+'</div>';
    const packControls = '<div class="rawr-section-head compare-head"><div><h3>Packs de Power</h3><p>Custo por 100k Power via Packs de Power.</p></div><label>Capacidade máxima <input id="maxCapacity" type="number" min="0" step="1" pattern="[0-9]*" value="'+esc(st.maxCapacity)+'"> kW</label></div><div class="rawr-pack-toolbar"><div>'+powerCounter('pack25',st.pack25,null,'+25% packs / dia')+'<small>50 💧 × N por compra — '+fmt(Math.max(0,intNatural(st.maxCapacity,0))*.25,2)+' cada</small></div><div>'+powerCounter('pack100',st.pack100,null,'+100% packs / dia')+'<small>150 💧 × N por compra — '+fmt(Math.max(0,intNatural(st.maxCapacity,0)),2)+' cada</small></div></div>'+crystalPanel+'<div class="rawr-summary-card"><h4>Resumo — diário</h4>'+ratioBar('Passivo (grátis)',passivePower,packMax,'green')+ratioBar('+25% packs',pack.p25,packMax,'cyan')+ratioBar('+100% packs',pack.p100,packMax,'cyan')+'<div class="rawr-summary-stats">'+statTile('Power total / dia',fmt(packTotal,1),'kW','blue')+statTile('Custo de cristal / dia',fmt(pack.crystals,0)+' 💧','≈ '+fmt(pack.cost)+' COIN','purple')+statTile('COIN efetivo / 100k Power',fmt(packCpp),'COIN',pack.cost?'red':'green')+statTile('Power grátis',fmt(packTotal?passivePower/packTotal*100:0,1),'% do total diário','green')+'</div></div>';
    $('tab-power').innerHTML = '<section class="advanced-panel rawr-power-panel"><div class="advanced-head"><div><h2>Calculadora de Power</h2><p>Custo diário de Power por 100k — via plantas ou packs. Configure e compare para encontrar a fonte mais barata.</p></div><span class="adv-pill">Beta '+VERSION+'</span></div>'+passiveHtml+activeHtml+'<div class="rawr-compare-label"><span>Comparar</span></div><section class="rawr-section">'+packControls+'</section><div id="powerComparison" class="adv-table-wrap rawr-cost-table" style="margin-top:12px"></div><div class="adv-note" style="margin-top:10px">Configure plantas passivas para obter Power grátis. Use Steamforge/Reactor como plantas de custo. Compare o COIN / 100k Power final na tabela.</div></section>';
    bindPower(st); renderPowerComparison(powerState());
  }

  function bindPower(st) {
    const save = () => {
      const next = {...powerState()};
      for(const id of ['airstreamLevel','airstreamCount','sunforgeLevel','sunforgeCount','steamLevel','steamUses','reactorLevel','reactorUses','pack25','pack100','maxCapacity']) { const el = $(id); if(el) next[id] = intNatural(el.value, next[id]); }
      for(const id of ['steamInput','reactorInput','crystalCoin']) { const el = $(id); if(el) next[id] = Math.max(0, num(el.value, next[id])); }
      const mode = $('crystalCoinMode'); if(mode) next.crystalCoinMode = mode.value === 'manual' ? 'manual' : 'auto';
      const selectedCrystalPack = q('input[name="crystalPackChoice"]:checked', $('tab-power')); if(selectedCrystalPack) next.crystalPackSelected = selectedCrystalPack.value || 'best';
      const crystalRows = qa('[data-crystal-row]', $('tab-power'));
      if(crystalRows.length) next.crystalShopPacks = crystalRows.map((row, i) => ({
        key: normalizeCrystalPacks(next.crystalShopPacks)[i]?.key || ('crystalPack'+(i+1)),
        label: row.querySelector('[data-crystal-label]')?.value || ('Pack '+(i+1)),
        crystals: intNatural(row.querySelector('[data-crystal-amount]')?.value, 0),
        usd: Math.max(0, num(row.querySelector('[data-crystal-usd]')?.value, 0))
      }));
      for(const id of ['steamFreeBoost','reactorFreeBoost']) { const el = $(id); if(el) next[id] = el.checked ? 1 : 0; }
      write(LS.power, next); return next;
    };
    qa('#tab-power input,#tab-power select').forEach(el => { if(el.id && el.id.startsWith('adv')) return; el.onchange = () => { save(); renderPower(); }; });
    qa('[data-power-step]').forEach(btn => btn.onclick = () => { const next = save(); const key = btn.dataset.powerStep; const plantMax = {airstreamCount:POWER_PLANTS.AIRSTREAM.maxOwned,sunforgeCount:POWER_PLANTS.SUNFORGE.maxOwned}[key]; next[key] = Math.max(0, intNatural(next[key],0) + Number(btn.dataset.delta||0)); if(plantMax) next[key] = Math.min(plantMax, next[key]); write(LS.power, next); renderPower(); });
    qa('[data-boost-target]').forEach(btn => btn.onclick = () => { const next = save(); next[btn.dataset.boostTarget] = num(btn.dataset.boostValue, 1); write(LS.power, next); renderPower(); });
  }

  function renderPowerComparison(st) {
    const rows = []; const cap = Math.max(0, intNatural(st.maxCapacity, 0));
    const crystalCoinUsed = crystalCoinEffective(st);
    const air = passiveStats(st,'AIRSTREAM'), sun = passiveStats(st,'SUNFORGE');
    const passive = air.powerDay+sun.powerDay;
    const steam = activeStats(st,'STEAMFORGE'), reactor = activeStats(st,'REACTOR');
    for(const r of [steam, reactor]) {
      const p = POWER_PLANTS[r.plant]; if(r.powerDay <= 0) continue;
      rows.push({method:p.label+' Nv '+r.level,period:r.uses+' / dia',power:r.powerDay+passive,crystal:0,resourceCost:r.costDay,extra:fmt(r.powerActivation,1)+' Power / ativação · '+fmt(r.inputAmount,4)+' '+p.input+' / ativação'+(passive>0?' + desconto passivo':'')});
    }
    for(const pack of POWER_PACKS) {
      for(let i = 1; i <= 3; i++) {
        const crystal = packCrystalCost(pack, i); const packPower = cap*pack.pct; const power = packPower+(passive>0?passive:0);
        rows.push({method:pack.label+' #'+i,period:fmt(crystal,0)+' 💧 / compra',power,crystal,resourceCost:crystal*crystalCoinUsed,extra:fmt(packPower,1)+' Power do pack · '+fmt(crystalCoinUsed,6)+' COIN/💧'+(passive>0?' + '+fmt(passive,1)+' passivo grátis':'')});
      }
    }
    const costPerPower = row => row.resourceCost === null || row.power <= 0 ? Infinity : row.resourceCost / row.power * 100000;
    rows.sort((a, b) => costPerPower(a) - costPerPower(b));
    const html = '<table class="adv-table"><thead><tr><th>Método</th><th>Período</th><th class="right">Power</th><th>Cristais</th><th class="right">Custo (COIN)</th><th class="right">COIN / 100k</th><th></th></tr></thead><tbody>'+(rows.length?rows.map((r,i) => { const cpp = costPerPower(r); const isBest = i === 0 && Number.isFinite(cpp); const tone = r.resourceCost ? (isBest ? 'profit-good' : 'profit-neutral') : 'profit-neutral'; return '<tr '+(isBest?'class="rawr-best-row"':'')+'><td><b>'+(isBest?'★ ':'')+esc(r.method)+'</b><br><small>'+esc(r.extra)+'</small></td><td>'+esc(r.period)+'</td><td class="right"><b class="blue">'+fmt(r.power,1)+'</b></td><td>'+(r.crystal?crystalBadge(r.crystal):'—')+'</td><td class="right">'+fmt(r.resourceCost)+'</td><td class="right profit-cell '+tone+'"><strong>'+(r.resourceCost === null ? 'sem preço' : fmt(cpp))+'</strong></td><td>'+(isBest&&r.power>0?'<button type="button" id="useBestPower" data-price="'+cpp+'">Usar como preço de Power</button>':'')+'</td></tr>'; }).join(''):'<tr><td colspan="7">Configure plantas ativas ou aguarde o preço de COIN carregar para ver a comparação.</td></tr>')+'</tbody></table>';
    const host = $('powerComparison'); if(host) host.innerHTML = '<h3 class="rawr-table-title">Comparação de custos</h3><p class="rawr-table-sub">Todos os métodos normalizados em COIN / 100k Power — ordenado do mais barato para o mais caro. Packs usam '+fmt(crystalCoinUsed,6)+' COIN/💧.</p>'+html;
    const use = $('useBestPower'); if(use) use.onclick = () => { saveEconomy({powerPricePer100k:num(use.dataset.price,0)}); renderPower(); };
  }

  function matrixSymbols() { return Object.keys(RESOURCES).filter(s => Array.isArray(RECIPES[s]) && RECIPES[s].length).sort(rawrSymbolSort); }
  function matrixGlobalDoubleActive() {
    const shared = window.CW_TEST_HOOKS?.state;
    if(shared && typeof shared.globalDouble === 'boolean') return !!shared.globalDouble;
    return localStorage.getItem('craftworld.local.globalDoubleBoost.v1') === '1';
  }
  function setMatrixGlobalDouble(active) {
    const on = !!active;
    if(window.CW_TEST_HOOKS?.state) window.CW_TEST_HOOKS.state.globalDouble = on;
    localStorage.setItem('craftworld.local.globalDoubleBoost.v1', on ? '1' : '0');
    const topSwitch = $('globalDoubleBoost');
    if(topSwitch) topSwitch.checked = on;
    window.CW_TEST_HOOKS?.render?.();
  }
  function renderMatrix() {
    if(!FEATURES.includes('matrix') || !$('tab-matrix')) return;
    const symbols = matrixSymbols();
    const cfg = { masteryBySymbol:{}, ...read(LS.matrix,{}) };
    const sharedMastery = window.CW_TEST_HOOKS?.state?.mastery || {};
    const globalDouble = matrixGlobalDoubleActive();
    const matrixBoostMultiplier = globalDouble ? 2 : 1;
    const e = economy();
    const masteryFor = s => {
      const local = (cfg.masteryBySymbol||{})[s];
      if(local !== undefined) return intNatural(local, 0);
      const shared = sharedMastery[s];
      if(shared !== undefined) return intNatural(shared, 0);
      return 0;
    };
    const exactLevelExists = (symbol, level) => (RECIPES[symbol] || []).some(r => Number(r.level) === Number(level));
    const matrixFmt = v => {
      const x = Number(v);
      if(!Number.isFinite(x)) return '·';
      const digits = Math.abs(x) >= 100 ? 1 : 2;
      return (x > 0 ? '+' : '') + fmt(x, digits);
    };
    const tokenHead = symbols.map(s => '<th class="matrix-token-head" title="'+esc(s)+'"><img src="./resource_icons/'+String(s).toLowerCase()+'.png" onerror="this.style.display=\'none\'" alt="'+esc(s)+'"><small>'+esc(s)+'</small></th>').join('');
    const masteryRow = symbols.map(s => BASE_RESOURCES.has(s)
      ? '<th><select class="matrix-mastery-select" title="Mastery não se aplica a '+esc(s)+'" disabled><option>--</option></select></th>'
      : '<th><select class="matrix-mastery-select" title="Mastery '+esc(s)+'" data-matrix-mastery="'+esc(s)+'">'+Array.from({length:11},(_,i) => '<option value="'+i+'" '+(masteryFor(s)===i?'selected':'')+'>'+i+'</option>').join('')+'</select></th>'
    ).join('');
    const matrixValues = [];
    const matrixLevels = Array.from({length:50},(_,idx) => idx + 1);
    matrixLevels.forEach(lv => {
      symbols.forEach(sym => {
        if(!exactLevelExists(sym, lv)) return;
        const probe = prodModel(sym, lv, BASE_RESOURCES.has(sym) ? 0 : masteryFor(sym), matrixBoostMultiplier, { strictPrices:true });
        const val = probe ? probe.profitHr : null;
        if(Number.isFinite(val)) matrixValues.push(val);
      });
    });
    const sortedAbs = matrixValues.map(v => Math.abs(v || 0)).filter(v => Number.isFinite(v) && v > 0).sort((a,b) => a-b);
    const scaleValue = sortedAbs.length ? (sortedAbs[Math.floor(sortedAbs.length * 0.90)] || sortedAbs[sortedAbs.length - 1] || 1) : 1;
    const matrixTone = val => {
      if(!Number.isFinite(val)) return { cls:'matrix-empty', style:'' };
      if(Math.abs(val) < 0.001) return { cls:'zero', style:'background:#0F0F23;color:#6B67A0;border:1px solid rgba(45,43,82,.65);' };
      const positive = val > 0;
      const ratio = Math.min(Math.sqrt(Math.abs(val) / Math.max(scaleValue, 1e-9)), 1);
      const alpha = (0.18 + ratio * 0.62).toFixed(3);
      const bg = positive ? 'rgba(34,197,94,'+alpha+')' : 'rgba(239,68,68,'+alpha+')';
      const glow = positive ? 'rgba(34,197,94,.22)' : 'rgba(239,68,68,.22)';
      return { cls: positive ? 'pos' : 'neg', style:'background:'+bg+';border:1px solid rgba(45,43,82,.65);box-shadow:inset 0 0 0 1px '+glow+';' };
    };
    const rows = matrixLevels.map(lv => {
      return '<tr class="matrix-row"><td class="matrix-col-level"><b>'+lv+'</b></td>'+symbols.map(sym => {
        if(!exactLevelExists(sym, lv)) return '<td class="matrix-cell matrix-empty">·</td>';
        const m = prodModel(sym, lv, BASE_RESOURCES.has(sym) ? 0 : masteryFor(sym), matrixBoostMultiplier, { strictPrices:true });
        const v = m ? m.profitHr : null;
        const tone = matrixTone(v);
        return '<td class="matrix-cell matrix-profit '+tone.cls+'" style="'+tone.style+'"><strong>'+(m ? matrixFmt(v) : '·')+'</strong></td>';
      }).join('')+'</tr>';
    }).join('');
    const feeTipBuy = 'Compra no market: custo dos inputs = preço × (1 + Voya fee fixa de 2,50% + slippage configurado). Desligue se já possui os materiais.';
    const feeTipSell = 'Venda no market: receita = preço × (1 - Voya fee fixa de 2,50% - slippage configurado). Desligue se a produção for para uso próprio.';
    const matrixTools = '<div class="matrix-toolbar"><span class="matrix-toolbar-title">Configurações</span><label><input id="matrixGlobalDouble" type="checkbox" '+(globalDouble?'checked':'')+'> 2x boost geral</label><label class="matrix-slippage-box"><input id="matrixBuySlippageEnabled" type="checkbox" '+(e.buySlippageEnabled?'checked':'')+'> Compra <span class="tax-info-icon" tabindex="0" title="'+esc(feeTipBuy)+'">?</span> <input id="matrixBuySlippage" type="number" min="0" step="0.1" value="'+esc(e.buySlippagePct)+'">% slip</label><label class="matrix-slippage-box"><input id="matrixSellSlippageEnabled" type="checkbox" '+(e.sellSlippageEnabled?'checked':'')+'> Venda <span class="tax-info-icon" tabindex="0" title="'+esc(feeTipSell)+'">?</span> <input id="matrixSellSlippage" type="number" min="0" step="0.1" value="'+esc(e.sellSlippagePct)+'">% slip</label><label>Preço Power <input id="matrixPowerPrice" type="number" min="0" step="0.0001" value="'+esc(e.powerPricePer100k)+'"> COIN / 100k</label></div>';
    const missingNote = matrixValues.length ? '' : '<div class="matrix-note">Aguardando preços atualizados para preencher a matriz. Quando os preços chegam da API, esta aba é recalculada automaticamente.</div>';
    $('tab-matrix').innerHTML = '<section class="advanced-panel matrix-panel"><div class="advanced-head"><div><h2>Matriz de Fábricas</h2><p>COIN/hora por fábrica/mine — mastery não se aplica a EARTH, WATER e FIRE. Nível nas linhas, token nas colunas.</p></div>'+matrixTools+'</div><div class="adv-table-wrap matrix-table-wrap"><table class="adv-table matrix-table" style="min-width:'+(110+symbols.length*86)+'px"><thead><tr><th class="matrix-caption" colspan="'+(symbols.length+1)+'">COIN / HORA • POR FÁBRICA</th></tr><tr><th class="matrix-col-level">Mast.</th>'+masteryRow+'</tr><tr><th class="matrix-col-level">Lvl</th>'+tokenHead+'</tr></thead><tbody>'+rows+'</tbody></table></div><div class="matrix-note">Heatmap em gradiente: verde = lucro, vermelho = prejuízo. Cálculo usa os preços do cenário, Voya fee fixa de 2,50% + slippage somente quando compra/venda estiver marcada, e custo de Power configurado; Power é ignorado para EARTH/WATER/FIRE.</div>'+missingNote+'</section>';

    const saveMasteries = () => {
      const next = { ...cfg, masteryBySymbol:{...(cfg.masteryBySymbol||{})} };
      qa('[data-matrix-mastery]').forEach(sel => { next.masteryBySymbol[sel.dataset.matrixMastery] = intNatural(sel.value,0); });
      write(LS.matrix,next);
      renderMatrix();
    };
    const saveMatrixEconomy = () => {
      const current = economy();
      saveEconomy({
        ...current,
        buySlippageEnabled: !!$('matrixBuySlippageEnabled')?.checked,
        sellSlippageEnabled: !!$('matrixSellSlippageEnabled')?.checked,
        buySlippagePct: num($('matrixBuySlippage')?.value, current.buySlippagePct),
        sellSlippagePct: num($('matrixSellSlippage')?.value, current.sellSlippagePct),
        powerPricePer100k: num($('matrixPowerPrice')?.value, current.powerPricePer100k)
      });
      renderMatrix();
    };
    qa('[data-matrix-mastery]').forEach(sel => sel.onchange = saveMasteries);
    const g = $('matrixGlobalDouble'); if(g) g.onchange = e => { setMatrixGlobalDouble(e.target.checked); renderMatrix(); };
    ['matrixBuySlippageEnabled','matrixSellSlippageEnabled','matrixBuySlippage','matrixSellSlippage','matrixPowerPrice'].forEach(id => { const el = $(id); if(el) el.onchange = saveMatrixEconomy; });
  }

  const mpState = () => ({cart:[], pointsMult:1, xpMult:1, ...read(LS.masterpiece,{})});
  function renderMasterpiece() {
    if(!FEATURES.includes('masterpiece') || !$('tab-masterpiece')) return;
    const st = mpState();
    const symbols = Object.keys(MASTERPIECE.resources || {});
    const options = symbols.map(s => '<option value="'+s+'">'+s+'</option>').join('');
    const rows = symbols.map(s => {
      const m = MASTERPIECE.resources[s];
      const p = livePrice(s);
      const prod = prodModel(s, currentLevel(s), 0, 1, { strictPrices: true });
      const productionCost = prod?.costUnit ?? Infinity;
      const cost = Math.min(p ?? Infinity, productionCost);
      const mode = !Number.isFinite(cost) ? '—' : productionCost < (p ?? Infinity) ? 'Produzir' : 'Comprar';
      const costPerXp = Number.isFinite(cost) ? fmt(cost / (m.xp * num(st.xpMult,1))) : '--';
      return '<tr><td>'+icon(s)+'</td><td>'+fmt(m.points*num(st.pointsMult,1),0)+'</td><td>'+fmt(m.xp*num(st.xpMult,1),0)+'</td><td>'+fmt(p)+'</td><td>'+(Number.isFinite(cost)?fmt(cost/(m.points*num(st.pointsMult,1))):'--')+'</td><td>'+costPerXp+'</td><td>'+esc(mode)+'</td></tr>';
    }).join('');
    let totalPts=0,totalXp=0,totalCost=0;
    for(const item of st.cart) { const m = MASTERPIECE.resources[item.symbol]; if(!m) continue; const qty = num(item.qty,0); totalPts += m.points*qty*num(st.pointsMult,1); totalXp += m.xp*qty*num(st.xpMult,1); const unit = livePrice(item.symbol); totalCost = totalCost === null || (qty > 0 && unit === null) ? null : totalCost + qty * (unit ?? 0); }
    const tier = MASTERPIECE.tiers.findIndex(t => totalPts < t); const tierNum = tier<0?MASTERPIECE.tiers.length:tier; const next = MASTERPIECE.tiers[tierNum];
    $('tab-masterpiece').innerHTML = '<section class="advanced-panel"><div class="advanced-head"><div><h2>Calculadora de Obra-prima</h2><p>Contribuições, custo por ponto/XP e progresso de tier.</p></div><span class="adv-pill">Beta '+VERSION+'</span></div>'+'<div class="adv-grid"><div class="adv-card"><h3>Adicionar contribuição</h3><div class="adv-row"><label>Recurso<select id="mpSymbol">'+options+'</select></label><label>Quantidade<input id="mpQty" type="number" min="0" step="1" value="1"></label><button id="mpAdd" type="button">Adicionar</button></div><div class="adv-row"><label>Multiplicador de pontos<input id="mpPointsMult" type="number" step="0.01" value="'+esc(st.pointsMult)+'"></label><label>Multiplicador de XP<input id="mpXpMult" type="number" step="0.01" value="'+esc(st.xpMult)+'"></label><button id="mpSaveMult" type="button">Aplicar multiplicadores</button></div></div><div class="adv-card"><h3>Resultado</h3><span class="adv-pill">Pontos totais: '+fmt(totalPts,0)+'</span><span class="adv-pill">XP total: '+fmt(totalXp,0)+'</span><span class="adv-pill">Tier: '+tierNum+'</span><span class="adv-pill">Custo de mercado: '+fmt(totalCost)+' COIN</span><small>Progresso até o próximo tier: '+(next?fmt(Math.min(totalPts/next,1)*100,2):'100')+'%</small></div><div class="adv-card"><h3>Itens adicionados</h3><div class="mp-cart">'+(st.cart.length?st.cart.map((it,i)=>'<div class="mp-cart-row"><span>'+esc(it.symbol)+' x '+fmt(it.qty,0)+'</span><button type="button" data-mp-remove="'+i+'">remover</button></div>').join(''):'<small>Nenhum recurso adicionado.</small>')+'</div></div></div><div class="adv-table-wrap" style="margin-top:12px"><table class="adv-table"><thead><tr><th>Recurso</th><th>Pontos/unid.</th><th>XP/unid.</th><th>Preço</th><th>Custo/Ponto</th><th>Custo/XP</th><th>Mais barato</th></tr></thead><tbody>'+rows+'</tbody></table></div><div class="adv-note" style="margin-top:10px">Pontos/XP por recurso usando os dados do Craftworld. Custo/ponto e custo/XP calculados com os preços do cenário.</div></section>';
    $('mpAdd').onclick = () => { st.cart.push({symbol:$('mpSymbol').value,qty:num($('mpQty').value,1)}); write(LS.masterpiece,st); renderMasterpiece(); };
    $('mpSaveMult').onclick = () => { st.pointsMult = num($('mpPointsMult').value,1); st.xpMult = num($('mpXpMult').value,1); write(LS.masterpiece,st); renderMasterpiece(); };
    qa('[data-mp-remove]').forEach(b => b.onclick = () => { st.cart.splice(num(b.dataset.mpRemove,0),1); write(LS.masterpiece,st); renderMasterpiece(); });
  }

  function upgradeCostRows(symbol) {
    const uc = DATA.advanced?.upgradeCostByLevel?.[symbol] || {};
    return Object.keys(uc).map(k => Number(k)).filter(Number.isFinite).sort((a,b) => a-b);
  }
  function upgradeMaxTarget(symbol) {
    const rows = upgradeCostRows(symbol);
    // Chave 1 = upgrade Lv 0 → 1; então a maior chave também é o maior nível-alvo exibido.
    if(rows.length) return Math.max(...rows);
    const list = RECIPES[symbol] || [];
    return Math.max(1, ...list.map(r => Number(r.level) || 1));
  }
  function upgradeEntry(symbol, displayFromLevel) {
    const uc = DATA.advanced?.upgradeCostByLevel?.[symbol] || {};
    const key = intNatural(displayFromLevel, 0) + 1;
    return uc[key] || uc[String(key)] || null;
  }
  function levelLabel(level) {
    const lv = intNatural(level, 0);
    return lv === 0 ? 'Level 0 (sem máquina)' : 'Level ' + lv;
  }
  function factoryAsset(symbol) {
    return './resource_icons/' + symbol.toLowerCase() + '.png';
  }
  function resourceChip(symbol, amount, extra='') {
    return '<span class="up-resource-chip">'+icon(symbol)+'<strong>'+fmt(amount,2)+'</strong>'+(extra?'<small>'+esc(extra)+'</small>':'')+'</span>';
  }
  function recipeSnapshot(symbol, level) {
    if(intNatural(level, 0) === 0) return '<span class="adv-note">Lv 0: sem máquina instalada</span>';
    const r = recipeForLevel(symbol, level);
    if(!r) return '<span class="adv-note">Sem receita para Lv '+esc(level)+'</span>';
    const input = (r.inputs || []).map(i => fmt(i.amount,2)+' '+i.symbol).join(' + ') || 'Sem input';
    return '<span class="up-mini-stat"><small>Output</small><b>'+fmt(r.output,2)+'</b></span><span class="up-mini-stat"><small>Ciclo</small><b>'+fmt(num(r.seconds,0),0)+'s</b></span><span class="up-mini-stat"><small>Inputs</small><b>'+esc(input)+'</b></span>';
  }
  function renderUpgrade() {
    if(!FEATURES.includes('upgrade') || !$('tab-upgrade')) return;
    const saved = read(LS.upgrade,{});
    const symbols = Object.keys(DATA.advanced?.upgradeCostByLevel || {}).filter(s => (RECIPES[s]||[]).length > 0).sort((a,b) => {
      const ta = RESOURCES[a]?.tier || ''; const tb = RESOURCES[b]?.tier || '';
      if(ta !== tb) return ta.localeCompare(tb, undefined, {numeric:true});
      return a.localeCompare(b);
    });
    if(!symbols.length) {
      $('tab-upgrade').innerHTML = '<section class="advanced-panel"><div class="advanced-head"><div><h2>Calculadora de upgrades</h2><p>Nenhum dado de upgradeCostByLevel foi encontrado no data.js.</p></div><span class="adv-pill">Beta '+VERSION+'</span></div></section>';
      return;
    }
    const st = {symbol: symbols[0], from:0, to:1, ...saved};
    if(!symbols.includes(st.symbol)) st.symbol = symbols[0];
    const max = upgradeMaxTarget(st.symbol);
    st.from = Math.max(0, Math.min(max-1, intNatural(st.from,0)));
    st.to = Math.max(st.from+1, Math.min(max, intNatural(st.to, st.from+1)));
    const req = upgradeRequirements(st.symbol, st.from, st.to);
    const totals = req.resources || {};
    const pricedResources = resources => Object.entries(resources).map(([symbol, amount]) => {
      const unit = livePrice(symbol);
      return { symbol, amount, unit, cost: unit === null ? null : amount * unit };
    });
    const totalCost = rows => rows.some(row => row.cost === null) ? null : rows.reduce((sum, row) => sum + row.cost, 0);
    const resourceTotals = pricedResources(totals).sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0) || b.amount - a.amount);
    const totalCoinCost = totalCost(resourceTotals);
    const usd = coinUsd();
    const steps = [];
    const missing = [];
    for(let lv = st.from; lv < st.to; lv++) {
      const entry = upgradeEntry(st.symbol, lv);
      if(!entry) missing.push(lv);
      const stepReq = upgradeRequirements(st.symbol, lv, lv+1);
      const resources = pricedResources(stepReq.resources || {});
      const cost = entry ? totalCost(resources) : null;
      steps.push({lv, entry, resources, cost});
    }
    const selectedCategory = RESOURCES[st.symbol]?.category || 'factory';
    const currentProfileLevel = intNatural(window.CW_TEST_HOOKS?.state?.levels?.[st.symbol], 0);
    const currentProfileHtml = currentProfileLevel > 0 && currentProfileLevel < max ? '<button id="upUseProfile" type="button" class="btn-muted">Usar meu Lv '+currentProfileLevel+'</button>' : '';
    const fromOptions = Array.from({length:max},(_,i)=>i).map(lv => '<option value="'+lv+'" '+(lv===st.from?'selected':'')+'>'+levelLabel(lv)+'</option>').join('');
    const toOptions = Array.from({length:max-st.from},(_,i)=>st.from+i+1).map(lv => '<option value="'+lv+'" '+(lv===st.to?'selected':'')+'>'+levelLabel(lv)+'</option>').join('');
    const totalRows = resourceTotals.map(r => '<tr><td>'+icon(r.symbol)+'</td><td class="right"><b>'+fmt(r.amount,2)+'</b></td><td class="right">'+(r.unit>0?fmt(r.unit,8):'<span class="adv-warn">sem preço</span>')+'</td><td class="right"><b>'+fmt(r.cost,6)+'</b></td></tr>').join('');
    const stepRows = steps.map((step, idx) => {
      const resourcesHtml = step.resources.length ? step.resources.map(r => resourceChip(r.symbol, r.amount, (r.unit>0?fmt(r.cost,4)+' COIN':'sem preço'))).join('') : '<span class="adv-warn">Sem requisito cadastrado</span>';
      const inputHtml = step.entry?.inputs?.length ? step.entry.inputs.map(i => resourceChip(i.symbol, i.amount, 'input/ciclo')).join('') : '<span class="adv-note">Sem dados de input auxiliar</span>';
      return '<details class="up-step" '+(idx<3?'open':'')+'><summary><span>Lv '+step.lv+' → '+(step.lv+1)+'</span><b>'+fmt(step.cost,6)+' COIN</b></summary><div class="up-step-body"><div><h4>Recurso para upgrade</h4><div class="up-chip-row">'+resourcesHtml+'</div></div><div><h4>Receita após upgrade</h4><div class="up-chip-row muted">'+inputHtml+'</div></div></div></details>';
    }).join('');
    const quickTargets = [Math.min(max, st.from+1), Math.min(max, st.from+5), Math.min(max, 10), max].filter((v,i,a) => v > st.from && a.indexOf(v) === i);
    const targetButtons = quickTargets.map(v => '<button type="button" class="btn-muted" data-up-target="'+v+'">Lv '+v+'</button>').join('');
    const warnings = missing.length ? '<div class="up-warning">⚠ Existem níveis sem dados: '+missing.map(lv=>'Lv '+lv+' → '+(lv+1)).join(', ')+'. O total fica indisponível.</div>' : '';
    $('tab-upgrade').innerHTML = '<section class="advanced-panel upgrade-panel">'
      +'<div class="advanced-head upgrade-head"><div><h2>Calculadora de upgrades</h2><p>Compare os requisitos de cada nível e o custo total com os preços do cenário.</p></div><span class="adv-pill">Beta '+VERSION+'</span></div>'
      +'<div class="upgrade-hero"><div class="upgrade-machine-card"><div class="up-factory-glow"><img src="'+factoryAsset(st.symbol)+'" alt="'+esc(st.symbol)+' factory"></div><div><h3>'+esc(st.symbol)+'</h3><div class="up-factory-meta"><span>'+esc(selectedCategory)+'</span><span>'+max+' níveis</span></div></div></div>'
      +'<div class="adv-card upgrade-form"><h3>Simular faixa de níveis</h3><p class="adv-help">Selecione a fábrica, o nível atual e o nível desejado.</p><div class="adv-row"><label>Factory Type<select id="upSymbol">'+symbols.map(s=>'<option value="'+s+'" '+(s===st.symbol?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label>Current Level<select id="upFrom">'+fromOptions+'</select></label><label>Target Level<select id="upTo">'+toOptions+'</select></label><button id="upCalc" type="button">Calculate Upgrade Cost</button><button id="upClear" type="button" class="btn-muted">Clear All</button>'+currentProfileHtml+'</div><div class="up-quick-targets"><span>Atalhos:</span>'+targetButtons+'</div></div></div>'
      +'<div class="up-breakdown-card"><div class="up-breakdown-head"><div><h3>Upgrade Cost Breakdown</h3><p>'+esc(st.symbol)+' → '+levelLabel(st.from)+' to '+levelLabel(st.to)+' · '+(st.to-st.from)+' upgrades</p></div><div class="up-total"><small>Total Upgrade Cost</small><strong>'+fmt(missing.length ? null : totalCoinCost,6)+' COIN</strong>'+(usd > 0 && totalCoinCost !== null && !missing.length ? '<span>≈ $'+fmt(totalCoinCost*usd,4)+'</span>':'')+'</div></div>'
      +'<div class="up-stat-grid"><div>'+recipeSnapshot(st.symbol, st.from)+'</div><div>'+recipeSnapshot(st.symbol, st.to)+'</div><div class="up-mini-stat accent"><small>Recursos únicos</small><b>'+resourceTotals.length+'</b></div><div class="up-mini-stat accent"><small>Preço COIN</small><b>'+(usd>0?'$'+fmt(usd,4):'n/a')+'</b></div></div>'
      +'<div class="adv-table-wrap up-total-table"><table class="adv-table"><thead><tr><th>Resource</th><th class="right">Total Required</th><th class="right">Price per Unit</th><th class="right">Total Cost (COIN)</th></tr></thead><tbody>'+(totalRows||'<tr><td colspan="4">Nenhum requisito encontrado para esta fábrica/faixa.</td></tr>')+'</tbody><tfoot><tr><td>Total Upgrade Cost</td><td></td><td></td><td class="right"><b>'+fmt(missing.length ? null : totalCoinCost,6)+' COIN</b></td></tr></tfoot></table></div></div>'
      +'<div class="up-level-card"><div class="up-level-head"><h3>Level-by-Level Breakdown</h3><span>▼</span></div>'+warnings+'<div class="up-step-list">'+(stepRows||'<div class="adv-note">Sem etapas para exibir.</div>')+'</div></div>'
      +'<div class="up-disclaimer">O nível 0 representa uma fábrica ainda sem instalação. A primeira etapa calcula a passagem do nível 0 para o nível 1.</div>'
      +'</section>';
    const saveAndRender = () => { write(LS.upgrade,{symbol:$('upSymbol').value,from:intNatural($('upFrom').value,0),to:intNatural($('upTo').value,1)}); renderUpgrade(); };
    $('upCalc').onclick = saveAndRender;
    $('upSymbol').onchange = () => { write(LS.upgrade,{symbol:$('upSymbol').value,from:0,to:1}); renderUpgrade(); };
    $('upFrom').onchange = () => { const from = intNatural($('upFrom').value,0); const curMax = upgradeMaxTarget($('upSymbol').value); const nextTo = Math.max(from+1, Math.min(curMax, intNatural($('upTo').value, from+1))); write(LS.upgrade,{symbol:$('upSymbol').value,from,to:nextTo}); renderUpgrade(); };
    $('upTo').onchange = saveAndRender;
    $('upClear').onclick = () => { localStorage.removeItem(LS.upgrade); renderUpgrade(); };
    const profile = $('upUseProfile'); if(profile) profile.onclick = () => { const from = currentProfileLevel; write(LS.upgrade,{symbol:st.symbol,from,to:Math.min(max, from+1)}); renderUpgrade(); };
    qa('[data-up-target]').forEach(btn => btn.onclick = () => { write(LS.upgrade,{symbol:st.symbol,from:st.from,to:intNatural(btn.dataset.upTarget, st.to)}); renderUpgrade(); });
  }

  function renderAll() { renderPower(); renderMatrix(); renderMasterpiece(); renderUpgrade(); }
  function boot() {
    injectNav();
    const active = localStorage.getItem('craftworld.local.activeTab.v1');
    if(FEATURES.includes(active)) activate(active);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  window.CW_ADVANCED = { VERSION, FEATURES, economy, buySlip, sellSlip, energyCycleCost, energyHourCost, prodModel, renderAll, powerState };
})();
