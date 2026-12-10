import { useEffect, useMemo, useState } from 'react';
import { IconEye, IconEyeOff, IconPower, IconArrowUpRight, IconArrowDownRight } from '@tabler/icons-react';
import { COINS, getChart, formatUsd } from '../services/marketService';
import { CoinBanner } from './Brand3D';
import classes from './MarketDashboard.module.css';

const HIDE_KEY = 'bx_hide_balance';
const WALLET_KEYS = ['depositBalance', 'roiBalance', 'referralBalance', 'levelBalance', 'incentiveBalance', 'withdrawalBalance'];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function Change({ value, size = 12 }) {
  if (value == null) return <span className={classes.flat}>—</span>;
  const up = value >= 0;
  const Icon = up ? IconArrowUpRight : IconArrowDownRight;
  return (
    <span className={up ? classes.up : classes.down} style={{ fontSize: size }}>
      <Icon size={size + 1} stroke={2.4} />
      {up ? '+' : ''}
      {value.toFixed(2)}%
    </span>
  );
}

function CoinIcon({ coin, size = 34 }) {
  return (
    <span
      className={classes.coinIcon}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: `radial-gradient(circle at 35% 30%, ${coin.color}ee, ${coin.color}99 60%, ${coin.color}55)`,
        boxShadow: `0 0 14px ${coin.color}55`,
      }}
    >
      {coin.glyph}
    </span>
  );
}

/* ---------------- Total balance ---------------- */
export function BalanceCard({ wallet, btc }) {
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDE_KEY) === '1');
  const total = WALLET_KEYS.reduce((sum, k) => sum + (wallet?.[k] || 0), 0);
  const btcValue = btc?.price ? total / btc.price : null;

  const toggle = () => {
    setHidden((h) => {
      localStorage.setItem(HIDE_KEY, h ? '0' : '1');
      return !h;
    });
  };

  const mask = '••••••';

  return (
    <div className={`${classes.card} ${classes.balance}`}>
      <CoinBanner fx={0.85} fy={0.39} size={0.15} minis={30} stars={false} className={classes.coinBanner} />
      <div className={classes.balanceTop}>
        <div className={classes.greet}>
          {greeting()}
          <button className={classes.eye} onClick={toggle} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
            {hidden ? <IconEyeOff size={16} /> : <IconEye size={16} />}
          </button>
        </div>
        <span className={classes.pill}>TOTAL BALANCE</span>
      </div>

      <div className={classes.btcBig}>
        {hidden ? mask : btcValue != null ? btcValue.toFixed(8) : '—'} <span className={classes.btcUnit}>BTC</span>
      </div>

      <div className={classes.balanceBottom}>
        <div>
          <div className={classes.label}>USD VALUE</div>
          <div className={classes.usd}>
            {hidden ? mask : `$${total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}{' '}
            <span className={classes.usdUnit}>USDT</span>
          </div>
        </div>
        <div className={classes.market}>
          <div className={classes.label}>BTC PRICE</div>
          <div className={classes.marketPrice}>{formatUsd(btc?.price, 2)}</div>
          <Change value={btc?.change} />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Earning engine status ---------------- */
export function EngineCard({ activePackages, todayRoiRate, onPower }) {
  const running = activePackages > 0;
  return (
    <div className={`${classes.card} ${classes.engine}`}>
      <button
        className={`${classes.power} ${running ? classes.powerOn : ''}`}
        onClick={onPower}
        aria-label={running ? 'View active packages' : 'Start earning'}
      >
        <IconPower size={24} stroke={2.4} />
      </button>
      <div className={classes.engineText}>
        <div className={classes.engineTitle}>
          ROI Engine <span className={running ? classes.statusOn : classes.statusIdle}>{running ? 'Running' : 'Idle'}</span>
        </div>
        <div className={classes.engineSub}>
          {running
            ? `${activePackages} active package${activePackages > 1 ? 's' : ''} · Today ${todayRoiRate != null ? `${todayRoiRate}%` : '—'}`
            : 'Tap power to activate a package'}
        </div>
      </div>
      <div className={classes.speed}>
        <div className={classes.speedValue}>{todayRoiRate != null ? `${todayRoiRate}%` : '0.00%'}</div>
        <div className={classes.label}>DAILY ROI</div>
      </div>
    </div>
  );
}

/* ---------------- Coin selector ---------------- */
export function CoinSelector({ selected, onSelect, prices }) {
  return (
    <div className={`${classes.coins} bx-hscroll`}>
      {COINS.map((c) => {
        const active = c.symbol === selected;
        return (
          <button
            key={c.symbol}
            className={`${classes.coinCard} ${active ? classes.coinActive : ''}`}
            onClick={() => onSelect(c.symbol)}
            aria-pressed={active}
          >
            <CoinIcon coin={c} />
            <div className={classes.coinSym}>{c.symbol}</div>
            <div className={classes.coinAlgo}>{c.algo}</div>
            {prices?.[c.symbol] && <div className={classes.coinPrice}>{formatUsd(prices[c.symbol].price)}</div>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Price chart ---------------- */
function buildPath(points, w, h, pad = 6) {
  if (points.length < 2) return null;
  const ys = points.map((p) => p[1]);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const span = max - min || 1;
  const step = w / (points.length - 1);
  const coords = points.map((p, i) => [i * step, pad + (h - pad * 2) * (1 - (p[1] - min) / span)]);
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  return { line, area: `${line} L${w} ${h} L0 ${h} Z`, last: coords[coords.length - 1] };
}

export function PriceChartCard({ symbol, price }) {
  const [state, setState] = useState({ symbol: null, points: [], error: false });
  const coin = COINS.find((c) => c.symbol === symbol) || COINS[0];

  useEffect(() => {
    let alive = true;
    getChart(symbol)
      .then((pts) => {
        // Down-sample to ~96 points so the path stays light.
        const stride = Math.max(1, Math.floor(pts.length / 96));
        if (alive) setState({ symbol, points: pts.filter((_, i) => i % stride === 0), error: false });
      })
      .catch(() => alive && setState({ symbol, points: [], error: true }));
    return () => {
      alive = false;
    };
  }, [symbol]);

  const loading = state.symbol !== symbol;
  const W = 340;
  const H = 150;
  const path = useMemo(() => buildPath(loading ? [] : state.points, W, H), [state, loading]);
  const up = (price?.change ?? 0) >= 0;
  const stroke = up ? '#F7931A' : '#E74C3C';

  return (
    <div className={`${classes.card} ${classes.chartCard}`}>
      <div className={classes.chartHead}>
        <div>
          <div className={classes.chartTitle}>
            <CoinIcon coin={coin} size={22} /> {coin.symbol} Price
          </div>
          <div className={classes.chartPrice}>{formatUsd(price?.price, 2)}</div>
        </div>
        <div className={classes.chartChange}>
          <Change value={price?.change} size={13} />
          <div className={classes.label}>24H</div>
        </div>
      </div>

      <div className={classes.chartBox}>
        {path ? (
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={classes.chartSvg}>
            <defs>
              <linearGradient id={`fill-${symbol}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={stroke} stopOpacity="0.35" />
                <stop offset="1" stopColor={stroke} stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`stroke-${symbol}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#E74C3C" />
                <stop offset="1" stopColor={stroke} />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="rgba(255,255,255,0.05)" strokeDasharray="3 5" />
            ))}
            <path d={path.area} fill={`url(#fill-${symbol})`} />
            <path
              d={path.line}
              fill="none"
              stroke={`url(#stroke-${symbol})`}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={path.last[0]} cy={path.last[1]} r="3.5" fill={stroke} />
          </svg>
        ) : (
          <div className={classes.chartEmpty}>{loading ? 'Loading chart…' : 'Market data unavailable right now'}</div>
        )}
      </div>
    </div>
  );
}
