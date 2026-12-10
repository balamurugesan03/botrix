import { IconTrendingUp, IconUsers, IconShieldCheck, IconClockHour4 } from '@tabler/icons-react';
import { useRef } from 'react';
import { useMediaQuery } from '@mantine/hooks';
import BrandLogo from '../components/BrandLogo';
import { Logo3D, Word3D, CoinBanner } from '../components/Brand3D';
import Card3D from '../components/Card3D';
import AuthMarketTicker from '../components/AuthMarketTicker';
import classes from './AuthLayout.module.css';

const FEATURES = [
  { icon: IconTrendingUp, text: 'Daily ROI with admin-managed rates, up to 2x capital return' },
  { icon: IconUsers, text: 'Instant referral bonus plus 5-level income across your network' },
  { icon: IconShieldCheck, text: 'OTP-secured withdrawals and full KYC verification' },
  { icon: IconClockHour4, text: 'Real-time wallet tracking across every income stream' },
];

export default function AuthLayout({ title, subtitle, children }) {
  const stageRef = useRef(null);
  const mobileStageRef = useRef(null);
  const mobile = useMediaQuery('(max-width: 900px)');
  return (
    <div className={classes.wrapper}>
      {/* full-screen 3D layer: the swapping coin sits on the stage, its blast fills the screen */}
      {mobile ? (
        <CoinBanner key="m" anchorRef={mobileStageRef} size={0.42} minis={28} stars={false} className={`${classes.universe} ${classes.universeTop}`} />
      ) : (
        <CoinBanner key="d" anchorRef={stageRef} size={0.42} className={classes.universe} />
      )}
      <div className={classes.side}>
        <div className={classes.content}>
          <div className={`${classes.brand} bx-brand`}>
            <Logo3D size={46} />
            <Word3D text="BOTRIX" fontSize={24} />
          </div>

          <div ref={stageRef} className={classes.coinStage} aria-hidden="true" />

          <div className={classes.headline}>{title}</div>
          <div className={classes.subcopy}>{subtitle}</div>

          <div className={classes.features}>
            {FEATURES.map((f, i) => (
              <div className={classes.feature} key={i}>
                <div className={classes.featureIcon}>
                  <f.icon size={17} color="#fff" />
                </div>
                <div className={classes.featureText}>{f.text}</div>
              </div>
            ))}
          </div>
        </div>

        <div className={classes.footer}>© {new Date().getFullYear()} Botrix Trading Co. All rights reserved.</div>
      </div>

      <div className={classes.main}>
        <Card3D header={<AuthMarketTicker />}>
          <div className={classes.mobileBrand}>
            <BrandLogo size={44} subtitle="Trading Platform" />
            <div ref={mobileStageRef} className={classes.mobileStage} aria-hidden="true" />
          </div>
          {children}
        </Card3D>
      </div>
    </div>
  );
}
