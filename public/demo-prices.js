(function () {
  'use strict';

  // Invented, fixed values for exploring the historical rules without a network.
  const pricesInCoin = {
    EARTH: 0.012, WATER: 0.021, FIRE: 0.017,
    MUD: 0.053, CLAY: 0.48, SAND: 1.72, COPPER: 65,
    SEAWATER: 0.42, HEAT: 0.27, ALGAE: 2.08, LAVA: 1.26,
    CERAMICS: 165, STEEL: 315, OXYGEN: 7.6, GLASS: 306,
    GAS: 17.2, STONE: 741, STEAM: 19.2, SCREWS: 1120,
    FUEL: 49, CEMENT: 4230, OIL: 173, ACID: 2460, SULFUR: 2790,
    PLASTICS: 16350, FIBERGLASS: 8400, ENERGY: 420, HYDROGEN: 900, DYNAMITE: 61900
  };
  const coinUsd = 0.0024;
  const prices = Object.fromEntries(Object.entries(pricesInCoin).map(([symbol, tokenCoin]) => [
    symbol, { symbol, tokenCoin, tokenUsd: tokenCoin * coinUsd, status: 'ok', sourceMarket: 'demo' }
  ]));
  const total = Object.keys(prices).length;

  window.CW_DEMO_PRICES = {
    coinUsd,
    sourcePrice: 'Cenário fictício',
    counts: { total, ok: total, missing: 0 },
    prices
  };
})();
