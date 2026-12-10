import { useLivePrices, formatUsd } from '../services/marketService';
import classes from './AuthMarketTicker.module.css';

const SHOWN = ['BTC', 'ETH', 'SOL'];

// Live 24h prices from the public market feed; shows "—" when the feed is unavailable.
export default function AuthMarketTicker() {
  const prices = useLivePrices();
  return (
    <div className={classes.bar}>
      <span className={classes.live}>
        <span className={classes.dot} />
        LIVE
      </span>
      {SHOWN.map((sym) => {
        const p = prices?.[sym];
        const up = (p?.change ?? 0) >= 0;
        return (
          <div className={classes.item} key={sym}>
            <span className={classes.sym}>{sym}</span>
            <span className={classes.price}>{p ? formatUsd(p.price, p.price >= 1000 ? 0 : 2) : '—'}</span>
            {p && (
              <span className={up ? classes.up : classes.down}>
                {up ? '▲' : '▼'} {Math.abs(p.change).toFixed(2)}%
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
