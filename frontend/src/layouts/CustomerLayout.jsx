import { useEffect, useRef, useState } from 'react';
import { Menu, Indicator, Text, Button, MantineProvider } from '@mantine/core';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { appTheme } from '../theme.js';
import {
  IconLayoutGrid,
  IconCpu,
  IconUsers,
  IconArrowUpRight,
  IconWallet,
  IconLock,
  IconBell,
  IconSettings,
  IconLogout,
  IconUserCircle,
  IconHeadset,
  IconFileCheck,
} from '@tabler/icons-react';
import { useAuth } from '../context/AuthContext';
import { myUnreadCount as mySupportUnreadCount, SUPPORT_READ_EVENT } from '../services/supportService';
import { myUnreadCount as myNotificationUnreadCount, NOTIFICATIONS_READ_EVENT } from '../services/notificationService';
import BrandLogo from '../components/BrandLogo';
import classes from './CustomerLayout.module.css';

const UNREAD_POLL_INTERVAL = 15000;

const NAV = [
  { to: '/', label: 'Home', icon: IconLayoutGrid },
  { to: '/deposit', label: 'Deposit', icon: IconCpu },
  { to: '/team', label: 'Team', icon: IconUsers },
  { to: '/withdraw', label: 'Withdraw', icon: IconArrowUpRight },
  { to: '/wallet', label: 'Wallet', icon: IconWallet },
];

function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export default function CustomerLayout() {
  const { user, logout, isImpersonating, returnToAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [supportUnread, setSupportUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const mainRef = useRef(null);

  // Every page fades + rises in on navigation.
  useEffect(() => {
    if (!mainRef.current) return;
    gsap.fromTo(mainRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const load = () => mySupportUnreadCount().then((res) => setSupportUnread(res.count)).catch(() => {});
    load();
    const interval = setInterval(load, UNREAD_POLL_INTERVAL);
    window.addEventListener(SUPPORT_READ_EVENT, load);
    return () => {
      clearInterval(interval);
      window.removeEventListener(SUPPORT_READ_EVENT, load);
    };
  }, []);

  useEffect(() => {
    const load = () => myNotificationUnreadCount().then((res) => setNotifUnread(res.count)).catch(() => {});
    load();
    const interval = setInterval(load, UNREAD_POLL_INTERVAL);
    window.addEventListener(NOTIFICATIONS_READ_EVENT, load);
    return () => {
      clearInterval(interval);
      window.removeEventListener(NOTIFICATIONS_READ_EVENT, load);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleReturnToAdmin = () => {
    returnToAdmin();
    navigate('/admin/users');
  };

  const inactive = user && user.status !== 'active';
  const showBanner = inactive && location.pathname !== '/deposit';

  return (
    <MantineProvider theme={appTheme} cssVariablesSelector=".botrix-app" forceColorScheme="dark">
      <div className={`botrix-app ${classes.shell}`}>
        {isImpersonating && (
          <div className={classes.impersonate}>
            <Text size="xs" fw={600} c="orange">
              Admin session: viewing as {user?.name}
            </Text>
            <Button size="compact-xs" color="orange" onClick={handleReturnToAdmin}>
              Return to Admin
            </Button>
          </div>
        )}

        <header className={classes.header}>
          <div className={classes.headerInner}>
            <BrandLogo size={40} subtitle="Trading Platform" onClick={() => navigate('/')} />
            <div className={classes.headerActions}>
              <button className={classes.iconBtn} onClick={() => navigate('/kyc')} aria-label="Security & KYC" title="Security & KYC">
                <IconLock size={18} />
              </button>
              <Indicator color="red" size={15} label={notifUnread > 9 ? '9+' : notifUnread} disabled={notifUnread === 0} offset={4}>
                <button className={classes.iconBtn} onClick={() => navigate('/notifications')} aria-label="Notifications" title="Notifications">
                  <IconBell size={18} />
                </button>
              </Indicator>
              <Menu shadow="md" width={210} position="bottom-end">
                <Menu.Target>
                  <button className={classes.avatarBtn} aria-label="Account menu">
                    <span>{getInitials(user?.name)}</span>
                    <span className={classes.avatarGear}>
                      <IconSettings size={10} stroke={2.4} />
                    </span>
                  </button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>{user?.name}</Menu.Label>
                  <Menu.Item leftSection={<IconUserCircle size={15} />} onClick={() => navigate('/profile')}>
                    Profile
                  </Menu.Item>
                  <Menu.Item leftSection={<IconFileCheck size={15} />} onClick={() => navigate('/kyc')}>
                    KYC Verification
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconHeadset size={15} />}
                    rightSection={supportUnread ? <span className={classes.menuBadge}>{supportUnread}</span> : null}
                    onClick={() => navigate('/support')}
                  >
                    Support
                  </Menu.Item>
                  <Menu.Item leftSection={<IconBell size={15} />} onClick={() => navigate('/notifications')}>
                    Notifications
                  </Menu.Item>
                  <Menu.Divider />
                  <Menu.Item leftSection={<IconLogout size={15} />} color="red" onClick={handleLogout}>
                    Logout
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          </div>
        </header>

        <main className={`${classes.main} ${showBanner ? classes.mainWithBanner : ''}`}>
          <div ref={mainRef}>
            <Outlet />
          </div>
        </main>

        {showBanner && (
          <div className={classes.banner}>
            <div className={classes.bannerIcon}>
              <IconLock size={20} stroke={2.2} />
            </div>
            <div className={classes.bannerText}>
              <div className={classes.bannerTitle}>Your account is not active yet</div>
              <div className={classes.bannerSub}>Make a deposit to unlock earnings.</div>
            </div>
            <button className={classes.bannerBtn} onClick={() => navigate('/deposit')}>
              Deposit
            </button>
          </div>
        )}

        <nav className={classes.nav} aria-label="Main">
          {NAV.map((item) => {
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
            return (
              <button
                key={item.to}
                className={`${classes.navItem} ${active ? classes.navItemActive : ''}`}
                onClick={() => navigate(item.to)}
                aria-current={active ? 'page' : undefined}
              >
                <span className={classes.navIcon}>
                  <item.icon size={21} stroke={1.8} />
                </span>
                <span className={classes.navLabel}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </MantineProvider>
  );
}
