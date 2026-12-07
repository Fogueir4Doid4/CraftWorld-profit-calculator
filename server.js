'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const DEFAULT_PORT = Number(process.env.PORT || 8787);
const MAX_PORT_RETRIES = Number(process.env.PORT_RETRIES || 20);
let ACTIVE_PORT = DEFAULT_PORT;
const PUBLIC_DIR = path.join(__dirname, 'public');

const CONFIG = {
  refreshMs: 30 * 60 * 1000,
  network: 'ronin',
  dexTimeoutMs: 9000,
  geckoTimeoutMs: 10000,
  coinSymbol: 'COIN',
  usdSymbols: new Set(['USDC', 'USDT', 'USD']),
  coinUsdPool: '0x8d896c96ffcafbf12d86dd4510236de7bcfa7dcf',
  selectedPools: {
    USDC: '0x8d896c96ffcafbf12d86dd4510236de7bcfa7dcf',
    WRON: '0xda021b3d91f82bf2bcfc1a8709545c3a643d47de',
    EARTH: '0xc356cd52364541379ad4d31a889b7031e758220a',
    WATER: '0xf14ad4a21a9e71ba967b8b99e278d03a1933b44a',
    FIRE: '0xe973dc221bb031010ec673105ed8b04c9e713b9d',
    MUD: '0xb287ea5a5cd4f2b74571e30fdec96241aa5163d9',
    CLAY: '0x8b1a1b7b43a53904b0a05406c13399079e553501',
    SAND: '0x6d8839a585f7877a5e218a217c07334980f04a4a',
    COPPER: '0xc50152158d894a465998a010869a9e4ab6eb2814',
    SEAWATER: '0xd1d6bb059c97295f7437ad423111047cbcddf4c6',
    HEAT: '0x6ccd01c951e57d82be8dccb90c01a58bfb4d83cd',
    ALGAE: '0xe63f8cefea9a17a259bb3b375929bd10d5e1cdfa',
    LAVA: '0x54ae64826ca9d440ede8c33e6cf4cfa1a3aa5801',
    CERAMICS: '0xfa3a564b27deb29781f80032df662a4406eebef6',
    STEEL: '0x70c063f17dacb35e4b3df06c8f36020416a44a3c',
    OXYGEN: '0x4343846ebe54dcd40ba572275640230d533296e5',
    GLASS: '0x7aa1cc00ca62982ab10d12fd4f6b6687f33011ad',
    GAS: '0x4782e36bbe6e9abca5357d3e43a090fa772de71b',
    STONE: '0xda4145a4975b1219e85a233673187309c4840044',
    STEAM: '0x7bf03c63adfded079adbd9f807ccce0fd28b8fd8',
    SCREWS: '0x0016c4c602cc1a96a9d35fe133a7e374d3cdc26d',
    FUEL: '0x0f8f4dcf1b6eb9f5c0e8fbb9cd6879aa3983c8bc',
    CEMENT: '0x491a412400840651c243acfc1ed9947ffe8a4e8f',
    OIL: '0x6f363e6760876a4c66730fbbefccdd3014b6220c',
    ACID: '0xefc128c4cb990a5ecc88ff71e9efcc0eaef434d2',
    SULFUR: '0x346e30b7ca273fb001eec84fabf2b693617df710',
    PLASTICS: '0x0ab775634107063a7c16c6c8e0fd6bda1f219ae6',
    FIBERGLASS: '0x0ffb7bd0bc009a01f9f9e95a0f563bad2189f151',
    ENERGY: '0xb0a3c31aae83526fd6ee75aac552822d676f46b2',
    HYDROGEN: '0xbb155716cd99d7ef8fd3fb45c91d39958c95b088',
    DYNAMITE: '0x85172e7ff5040366fa5a3caf7b1bd969bb06b570'
  },
  tokenAddresses: {
    COIN: '0x7dc167e270d5ef683ceaf4afcdf2efbdd667a9a7',
    EARTH: '0xc89384cd2970c916dc75da8e11524ebe6d77fa07',
    WATER: '0x57a8eb80d6813aeeeb9c8e770011c016f980d581',
    FIRE: '0x0e8edc6f5cac5dcae036ad77fc0de4e72404e2fb',
    MUD: '0x1cc30b8fc5d4480b1740b1676e3636fb1270c524',
    CLAY: '0xa1af0dfa0884c7433f82bba89cb36e5b7b90a5c1',
    SAND: '0xac861e0d31080e3b491747a968df567f81bc8605',
    COPPER: '0x64ac88024e1bcc49e3ee145c165914f58998ec9b',
    SEAWATER: '0x84a162dfa5d818151bd8c8e804dae8cd96a0e15d',
    HEAT: '0x415363b5c4600aa776b6c39fed866dee15179ab8',
    ALGAE: '0x9acddde6564924042e8acfd5bd137374af9dfae5',
    LAVA: '0x78eb25b148995a4ee373e65e93474ef0ed0fcc9a',
    CERAMICS: '0x581e54c7a521519e98d256d39852e4c214cad697',
    STEEL: '0x798239fee069e2b5b3c58978aea92a3d0e16950c',
    OXYGEN: '0xcf2bd4cddce432090d6a9725bec7a6aed77b41f0',
    GLASS: '0xf7604075a0ed6b4f6537ba2bab19f1f44f5e7aa4',
    GAS: '0x91720484fc3569af94d5049835048c83a1d32fa2',
    STONE: '0xe7ad0fd3c832769437cc1240bffe5dff94fc9cf1',
    STEAM: '0x5f146dff3b6a3e89188a3953d621637452ba4407',
    SCREWS: '0xcc34d8e6a6f61358219d8e8a967ed7f191638449',
    FUEL: '0x677203f3fcc63fe85a5abc8e6479a88deb86717b',
    CEMENT: '0x04a581cf47ccc244a5ab715c7a105d63bbcb57ca',
    OIL: '0x27908a7052980b7537bcb72757cd59b57d5fae0b',
    ACID: '0xcd0c9f170e395ca1adc16ae9ae8107d50273e2e8',
    SULFUR: '0x85120a3d815e95fb8d68129593084bf97905f543',
    PLASTICS: '0x8eabb6a3a05af9fb514482a677b12008a2ed6422',
    FIBERGLASS: '0xab6b550c661862e637249d55207125ee6afe0aaa',
    ENERGY: '0xa3f0f293aee7ce8b4a3807bf9cc07942da4e51e8',
    HYDROGEN: '0xb7d11863d0d9c39764f981a95ab8af0aed714c48',
    DYNAMITE: '0x2918938cfde254cc76b68a4f6992927ee779104a'
  }
};

let cache = null;
let pending = null;
let diagnostics = [];

const norm = (v) => String(v || '').trim().toLowerCase();
const sym = (v) => String(v || '').trim().toUpperCase();
const num = (v) => { const n = Number(v); return v != null && v !== '' && Number.isFinite(n) ? n : null; };
const valid = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
function chunk(arr, n){ const out=[]; for(let i=0;i<arr.length;i+=n) out.push(arr.slice(i,i+n)); return out; }
function pairSymbol(a,b){ return `${a||'?'} / ${b||'?'}`.replace(' / ','/'); }
function findSymbolByPool(addr){ addr=norm(addr); return Object.entries(CONFIG.selectedPools).find(([,p])=>norm(p)===addr)?.[0] || null; }

async function fetchText(url, options={}, timeoutMs=8000){
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(), timeoutMs);
  try{
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    if(!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0,180).replace(/\s+/g,' ')}`);
    return text;
  } finally { clearTimeout(timer); }
}
async function fetchJson(url, options={}, timeoutMs=8000){ return JSON.parse(await fetchText(url, options, timeoutMs)); }

function pairCore(pair){
  const base=sym(pair?.baseToken?.symbol);
  const quote=sym(pair?.quoteToken?.symbol);
  return {base,quote,label:pairSymbol(base,quote)};
}
function coinUsdFromPair(pair){
  if(!pair) return null;
  const {base,quote}=pairCore(pair);
  const native=valid(pair.priceNative);
  const priceUsd=valid(pair.priceUsd);
  if(base==='COIN' && CONFIG.usdSymbols.has(quote)) return priceUsd;
  if(CONFIG.usdSymbols.has(base) && quote==='COIN' && native) return 1/native;
  return base==='COIN' ? priceUsd : null;
}
function tokenCoinFromPair(symbol, pair, coinUsd){
  if(!pair) return null;
  symbol=sym(symbol);
  const {base,quote}=pairCore(pair);
  const native=valid(pair.priceNative);
  if(symbol==='COIN') return 1;
  if(symbol==='USDC' && coinUsd) return 1/coinUsd;
  if(!native) return null;
  if(base===symbol && quote==='COIN') return native;
  if(base==='COIN' && quote===symbol) return 1/native;
  return null;
}
function rowFromDex(symbol, pair, coinUsd){
  const tokenCoin=tokenCoinFromPair(symbol,pair,coinUsd);
  const tokenUsd=symbol==='USDC' ? 1 : valid((tokenCoin&&coinUsd)?tokenCoin*coinUsd:pair.priceUsd);
  return {
    symbol, pairAddress: norm(pair.pairAddress), pairLabel: pairCore(pair).label,
    tokenCoin: valid(tokenCoin), tokenUsd,
    change1h: num(pair.priceChange?.h1), change24h: num(pair.priceChange?.h24),
    volumeHrUsd: num(pair.volume?.h1), liquidityUsd: num(pair.liquidity?.usd),
    sourceMarket: 'dexscreener'
  };
}
function rowFromGecko(symbol, pool, coinUsd){
  const attrs=pool.attributes||{};
  const base=sym(pool.baseSymbol), quote=sym(pool.quoteSymbol);
  const bpq=valid(attrs.base_token_price_quote_token);
  const qpb=valid(attrs.quote_token_price_base_token || (bpq?1/bpq:null));
  const baseUsd=valid(attrs.base_token_price_usd);
  const quoteUsd=valid(attrs.quote_token_price_usd);
  let tokenCoin=null, tokenUsd=null;
  if(symbol==='USDC') { tokenUsd=1; if(coinUsd) tokenCoin=1/coinUsd; }
  else if(base===symbol && quote==='COIN') { tokenCoin=bpq; tokenUsd=valid(baseUsd || (tokenCoin&&coinUsd?tokenCoin*coinUsd:null)); }
  else if(base==='COIN' && quote===symbol) { tokenCoin=qpb; tokenUsd=valid(quoteUsd || (tokenCoin&&coinUsd?tokenCoin*coinUsd:null)); }
  else if(base===symbol) { tokenUsd=baseUsd; if(tokenUsd&&coinUsd) tokenCoin=tokenUsd/coinUsd; }
  else if(quote===symbol) { tokenUsd=quoteUsd; if(tokenUsd&&coinUsd) tokenCoin=tokenUsd/coinUsd; }
  return {symbol,pairAddress:norm(attrs.address || pool.address),pairLabel:pairSymbol(base,quote),tokenCoin:valid(tokenCoin),tokenUsd:valid(tokenUsd),change1h:num(attrs.price_change_percentage?.h1),change24h:num(attrs.price_change_percentage?.h24),volumeHrUsd:num(attrs.volume_usd?.h1),liquidityUsd:num(attrs.reserve_in_usd),sourceMarket:'geckoterminal'};
}
function coinUsdFromGeckoPool(pool){
  if(!pool) return null;
  const attrs=pool.attributes||{};
  const base=sym(pool.baseSymbol), quote=sym(pool.quoteSymbol);
  const bpq=valid(attrs.base_token_price_quote_token);
  const baseUsd=valid(attrs.base_token_price_usd);
  const quoteUsd=valid(attrs.quote_token_price_usd);
  if(base==='COIN' && CONFIG.usdSymbols.has(quote)) return baseUsd || bpq;
  if(CONFIG.usdSymbols.has(base) && quote==='COIN') return quoteUsd || (bpq ? 1/bpq : null);
  return null;
}

async function sourceGecko(){
  const entries=Object.entries(CONFIG.selectedPools).map(([symbol,address])=>({symbol,address:norm(address)}));
  const prices={};
  let coinUsd=null;
  for(const group of chunk(entries,25)){
    const url=`https://api.geckoterminal.com/api/v2/networks/ronin/pools/multi/${group.map(x=>x.address).join(',')}?include=base_token,quote_token`;
    const json=await fetchJson(url,{headers:{accept:'application/json;version=20230302'}},CONFIG.geckoTimeoutMs);
    const included=new Map((json.included||[]).map(x=>[x.id,x]));
    for(const pool of json.data||[]){
      const attrs=pool.attributes||{};
      const address=norm(attrs.address || String(pool.id||'').split('_').pop());
      const symbol=group.find(x=>x.address===address)?.symbol || findSymbolByPool(address);
      if(!symbol) continue;
      const baseAttrs=included.get(pool.relationships?.base_token?.data?.id)?.attributes||{};
      const quoteAttrs=included.get(pool.relationships?.quote_token?.data?.id)?.attributes||{};
      pool.baseSymbol=baseAttrs.symbol;
      pool.quoteSymbol=quoteAttrs.symbol;
      if(address===norm(CONFIG.coinUsdPool) || symbol==='USDC') coinUsd=valid(coinUsdFromGeckoPool(pool)) || coinUsd;
      prices[symbol]=rowFromGecko(symbol,pool,coinUsd);
    }
  }
  // Recompute USDC and any row that needs coinUsd after COIN/USD is known.
  if(coinUsd){
    for(const [symbol,row] of Object.entries(prices)){
      if(row.tokenCoin && !row.tokenUsd) row.tokenUsd=valid(row.tokenCoin*coinUsd);
      if(row.tokenUsd && !row.tokenCoin) row.tokenCoin=valid(row.tokenUsd/coinUsd);
    }
  }
  return {coinUsd:valid(coinUsd),prices,source:'geckoterminal-multi'};
}
async function sourceDexPairsForEntries(entries, coinUsd){
  const prices={};
  let foundCoinUsd=null;
  await mapLimit(entries, 6, async (item)=>{
    const url=`https://api.dexscreener.com/latest/dex/pairs/ronin/${norm(item.address)}`;
    const json=await fetchJson(url,{headers:{accept:'application/json'}},CONFIG.dexTimeoutMs);
    const pair=(json.pairs||[])[0];
    if(!pair) return;
    if(item.symbol==='USDC' || norm(item.address)===norm(CONFIG.coinUsdPool)) foundCoinUsd=valid(coinUsdFromPair(pair)) || foundCoinUsd;
    prices[item.symbol]=rowFromDex(item.symbol,pair,coinUsd || foundCoinUsd);
  });
  return {coinUsd:valid(foundCoinUsd),prices,source:'dexscreener-pairs'};
}
async function sourceDexCoinUsd(){
  const one=[{symbol:'USDC', address:CONFIG.coinUsdPool}];
  return sourceDexPairsForEntries(one, null);
}
async function mapLimit(items,limit,fn){let i=0;async function worker(){while(i<items.length){const idx=i++;await fn(items[idx],idx);}}await Promise.all(Array.from({length:Math.min(limit,items.length)}, worker));}
async function sourceDexTokens(coinUsd){
  const prices={};
  let foundCoinUsd=null;
  const tokenAddrs=[...new Set(Object.values(CONFIG.tokenAddresses).map(norm))];
  for(const group of chunk(tokenAddrs,30)){
    const url=`https://api.dexscreener.com/tokens/v1/ronin/${group.join(',')}`;
    const json=await fetchJson(url,{headers:{accept:'application/json'}},CONFIG.dexTimeoutMs);
    const pairs=Array.isArray(json)?json:(json.pairs||[]);
    for(const pair of pairs){
      if(norm(pair.pairAddress)===norm(CONFIG.coinUsdPool)) foundCoinUsd=valid(coinUsdFromPair(pair)) || foundCoinUsd;
      const symbol=findSymbolByPool(pair.pairAddress);
      if(symbol && !prices[symbol]) prices[symbol]=rowFromDex(symbol,pair,coinUsd || foundCoinUsd);
    }
  }
  return {coinUsd:valid(foundCoinUsd),prices,source:'dexscreener-token-batch'};
}
function mergeRows(coinUsd, ...sources){
  const rows={};
  for(const symbol of Object.keys(CONFIG.selectedPools)){
    const srcs=sources.map(s=>s?.[symbol]||{});
    const first=(key)=>srcs.map(x=>x[key]).find(v=>v!==undefined&&v!==null&&v!=='') ?? null;
    const tokenCoin=valid(first('tokenCoin') || (first('tokenUsd')&&coinUsd ? first('tokenUsd')/coinUsd : null));
    const tokenUsd=valid((tokenCoin&&coinUsd?tokenCoin*coinUsd:null) || first('tokenUsd'));
    const volumeHrUsd=num(first('volumeHrUsd'));
    rows[symbol]={symbol,pairAddress:norm(CONFIG.selectedPools[symbol]),pairLabel:first('pairLabel')||`${symbol}/COIN`,tokenCoin,tokenUsd,change1h:num(first('change1h')),change24h:num(first('change24h')),volumeHrUsd,volumeHrCoin:volumeHrUsd&&coinUsd?volumeHrUsd/coinUsd:null,liquidityUsd:num(first('liquidityUsd')),sourceMarket:first('sourceMarket')||(tokenCoin?'indexer':'missing'),status:tokenCoin?'ok':'missing'};
  }
  return rows;
}

async function refresh(force=false){
  if(!force && cache && Date.now()-cache.updatedAt < CONFIG.refreshMs) return cache;
  if(pending) return pending;
  pending=(async()=>{
    const started=Date.now();
    const warnings=[];
    let gecko={coinUsd:null,prices:{}};
    let dexTokens={prices:{}};
    let dexCoin={coinUsd:null,prices:{}};
    try { gecko=await sourceGecko(); } catch(e) { warnings.push(`GeckoTerminal indisponível: ${e.message}`); }
    let coinUsd=valid(gecko.coinUsd);
    if(!coinUsd){
      try { dexCoin=await sourceDexCoinUsd(); coinUsd=valid(dexCoin.coinUsd); } catch(e) { warnings.push(`DexScreener COIN/USD indisponível: ${e.message}`); }
    }
    if(!coinUsd) warnings.push(`COIN/USD indisponível pela pool ${CONFIG.coinUsdPool}; mantendo atualização em COIN quando as pools de token responderem.`);
    try { dexTokens=await sourceDexTokens(coinUsd); coinUsd=valid(coinUsd || dexTokens.coinUsd); } catch(e) { warnings.push(`DexScreener tokens indisponível: ${e.message}`); }
    let rows=mergeRows(coinUsd, gecko.prices, dexTokens.prices, dexCoin.prices);
    let missing=Object.values(rows).filter(r=>r.status!=='ok').map(r=>r.symbol);
    if(missing.length){
      const entries=missing.map(symbol=>({symbol,address:CONFIG.selectedPools[symbol]}));
      try {
        const dexMissing=await sourceDexPairsForEntries(entries, coinUsd);
        rows=mergeRows(coinUsd, gecko.prices, dexTokens.prices, dexCoin.prices, dexMissing.prices);
      } catch(e) { warnings.push(`DexScreener fallback indisponível: ${e.message}`); }
    }
    missing=Object.values(rows).filter(r=>r.status!=='ok').map(r=>r.symbol);
    diagnostics = warnings;
    if (missing.length === Object.keys(rows).length) {
      throw new Error('Nenhuma pool histórica retornou um preço.');
    }
    cache={ok:true,updatedAt:Date.now(),tookMs:Date.now()-started,coinUsd:valid(coinUsd),coinUsdPool:CONFIG.coinUsdPool,sourcePrice:'GeckoTerminal multi + DexScreener token/pair fallback',counts:{total:Object.keys(CONFIG.selectedPools).length,ok:Object.values(rows).filter(r=>r.status==='ok').length,missing:missing.length},missing,diagnostics,prices:rows};
    return cache;
  })();
  try { return await pending; } finally { pending=null; }
}

const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png'
};

function sendJson(res, body, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

async function serveFile(pathname, method, res) {
  const relativeName = pathname === '/' ? 'index.html' : pathname.slice(1);
  const filePath = path.resolve(PUBLIC_DIR, relativeName);
  const relativePath = path.relative(PUBLIC_DIR, filePath);
  const contentType = CONTENT_TYPES[path.extname(filePath).toLowerCase()];
  if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath) || !contentType) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  try {
    const file = await fs.promises.readFile(filePath);
    res.writeHead(200, { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' });
    res.end(method === 'HEAD' ? undefined : file);
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) throw error;
    res.writeHead(404);
    res.end('Not found');
  }
}

async function handleRequest(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    res.end();
    return;
  }
  let url;
  let pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    sendJson(res, { ok: false, error: 'URL inválida.' }, 400);
    return;
  }
  try {
    if (pathname === '/api/prices') {
      sendJson(res, await refresh(url.searchParams.get('force') === '1'));
      return;
    }
    if (pathname === '/api/status') {
      sendJson(res, { cache, pending: Boolean(pending), diagnostics, activePort: ACTIVE_PORT });
      return;
    }
    await serveFile(pathname, req.method, res);
  } catch (error) {
    if (pathname === '/api/prices') {
      const message = 'Cotações indisponíveis para as pools históricas.';
      if (cache) {
        sendJson(res, { ...cache, stale: true, error: message, diagnostics });
        return;
      }
      sendJson(res, { ok: false, error: message, diagnostics }, 503);
      return;
    }
    console.error(error);
    sendJson(res, { ok: false, error: 'Erro interno.' }, 500);
  }
}

function startServer(port=DEFAULT_PORT, attemptsLeft=MAX_PORT_RETRIES){
  ACTIVE_PORT = port;
  const server = http.createServer(handleRequest);
  server.once('error', (err)=>{
    if(err && err.code === 'EADDRINUSE' && attemptsLeft > 0 && !process.env.PORT){
      const nextPort = port + 1;
      console.warn(`Port ${port} is already in use. Trying http://127.0.0.1:${nextPort} ...`);
      setTimeout(()=>startServer(nextPort, attemptsLeft - 1), 150);
      return;
    }
    if(err && err.code === 'EADDRINUSE'){
      console.error(`Port ${port} is already in use.`);
      console.error('Close the other Craft World window/process, or start with another port.');
      console.error('Windows PowerShell example: $env:PORT=8788; npm start');
      process.exit(1);
    }
    console.error(err);
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    const address = server.address();
    const actualPort = address && typeof address === 'object' ? address.port : port;
    ACTIVE_PORT = actualPort;
    console.log(`Craft World local calculator running at http://127.0.0.1:${actualPort}`);
    if(actualPort !== DEFAULT_PORT) console.log(`Default port ${DEFAULT_PORT} was busy, so this session is using port ${actualPort}.`);
    console.log('Press Ctrl+C to stop.');
  });
}
startServer();
