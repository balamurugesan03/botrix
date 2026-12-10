import { useEffect, useState } from 'react';

// Public market data (CoinGecko, no key, CORS-enabled). Everything here is best-effort:
// callers must cope with a rejected promise and show "—" rather than invented numbers.
const BASE = 'https://api.coingecko.com/api/v3';

export const COINS = [
  { symbol: 'BTC', id: 'bitcoin', name: 'Bitcoin', algo: 'SHA-256', color: '#F7931A', glyph: '₿' },
  { symbol: 'ETH', id: 'ethereum', name: 'Ethereum', algo: 'PoS', color: '#8C8CF7', glyph: 'Ξ' },
  { symbol: 'LTC', id: 'litecoin', name: 'Litecoin', algo: 'Scrypt', color: '#3D8BF2', glyph: 'Ł' },
  { symbol: 'DOGE', id: 'dogecoin', name: 'Dogecoin', algo: 'Scrypt', color: '#D9A52E', glyph: 'Ð' },
  { symbol: 'BNB', id: 'binancecoin', name: 'BNB', algo: 'PoSA', color: '#F0B90B', glyph: 'B' },
  { symbol: 'SOL', id: 'solana', name: 'Solana', algo: 'PoH', color: '#14F195', glyph: 'S' },
  { symbol: 'USDT', id: 'tether', name: 'Tether', algo: 'TRC-20', color: '#26A17B', glyph: '₮' },
];

const cache = new Map();
const TTL = 60_000;

async function getJson(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Market data ${res.status}`);
  const data = await res.json();
  cache.set(url, { at: Date.now(), data });
  return data;
}

// -> { BTC: { price, change }, ETH: {...}, ... }
export async function getPrices() {
  const ids = COINS.map((c) => c.id).join(',');
  const data = await getJson(`${BASE}/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
  const out = {};
  for (const c of COINS) {
    const row = data[c.id];
    if (row) out[c.symbol] = { price: row.usd, change: row.usd_24h_change ?? 0 };
  }
  return out;
}

// -> [[timestamp, price], ...] for the last 24h
export async function getChart(symbol) {
  const coin = COINS.find((c) => c.symbol === symbol) || COINS[0];
  const data = await getJson(`${BASE}/coins/${coin.id}/market_chart?vs_currency=usd&days=1`);
  return data.prices || [];
}

export function formatUsd(n, digits) {
  if (n == null || Number.isNaN(n)) return '—';
  const d = digits ?? (n >= 100 ? 2 : n >= 1 ? 3 : 5);
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, d), maximumFractionDigits: d })}`;
}

// Live prices shared by the dashboard widgets (refreshes every minute).
export function useLivePrices() {
  const [prices, setPrices] = useState(null);
  useEffect(() => {
    const load = () => getPrices().then(setPrices).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);
  return prices;
}
