import { useEffect, useState } from 'react';
import { Modal, Stack, Card, Text, Title, Group, Badge } from '@mantine/core';
import { IconSpeakerphone, IconClock } from '@tabler/icons-react';
import { myNotifications } from '../services/notificationService';
import { getPrices, COINS, formatUsd } from '../services/marketService';
import classes from './NotificationTicker.module.css';

const POLL_INTERVAL = 30000;
const PRICE_INTERVAL = 60000;
const LAST_SEEN_KEY = 'ticker_last_seen_notification_id';

function getLastSeenId() {
  try {
    return localStorage.getItem(LAST_SEEN_KEY);
  } catch {
    return null;
  }
}

function setLastSeenId(id) {
  try {
    localStorage.setItem(LAST_SEEN_KEY, id);
  } catch {
    // ignore (private mode / storage blocked) - callout just won't persist across visits
  }
}

function formatCountdown(ms) {
  if (ms <= 0) return 'Ended';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  parts.push(`${String(hours).padStart(2, '0')}h`);
  parts.push(`${String(minutes).padStart(2, '0')}m`);
  parts.push(`${String(seconds).padStart(2, '0')}s`);
  return parts.join(' ');
}

function Countdown({ target }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const diff = new Date(target).getTime() - now;

  return (
    <Badge color={diff <= 0 ? 'gray' : 'gold'} variant="light" leftSection={<IconClock size={12} />}>
      {diff <= 0 ? 'Ended' : formatCountdown(diff)}
    </Badge>
  );
}

// LIVE ticker: admin broadcasts (tap to open them) followed by live market prices.
export default function NotificationTicker() {
  const [items, setItems] = useState([]);
  const [prices, setPrices] = useState(null);
  const [opened, setOpened] = useState(false);
  const [lastSeenId, setLastSeenIdState] = useState(getLastSeenId);

  useEffect(() => {
    const load = () =>
      myNotifications('broadcast')
        .then((res) => setItems(res.notifications))
        .catch(() => {});
    load();
    const interval = setInterval(load, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const load = () => getPrices().then(setPrices).catch(() => {});
    load();
    const interval = setInterval(load, PRICE_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  const hasBroadcasts = items.length > 0;
  if (!hasBroadcasts && !prices) return null;

  // items are sorted newest-first, so items[0] is the latest broadcast.
  const latestId = hasBroadcasts ? items[0]._id : null;
  const isNew = hasBroadcasts && latestId !== lastSeenId;

  const handleOpen = () => {
    if (!hasBroadcasts) return;
    setOpened(true);
    setLastSeenId(latestId);
    setLastSeenIdState(latestId);
  };

  const segments = (keyPrefix) => [
    ...items.map((n) => (
      <span key={`${keyPrefix}${n._id}`} className={classes.seg}>
        <IconSpeakerphone size={14} className={classes.segIcon} />
        <b className={classes.gold}>{n.title}:</b>
        <span>{n.message}</span>
      </span>
    )),
    ...(prices
      ? COINS.filter((c) => prices[c.symbol]).map((c) => {
          const p = prices[c.symbol];
          const up = p.change >= 0;
          return (
            <span key={`${keyPrefix}${c.symbol}`} className={classes.seg}>
              <b className={classes.gold}>{c.symbol}</b>
              <span>{formatUsd(p.price)}</span>
              <span className={up ? classes.up : classes.down}>
                {up ? '+' : ''}
                {p.change.toFixed(2)}%
              </span>
            </span>
          );
        })
      : []),
  ];

  const textLength = items.reduce((n, i) => n + i.title.length + i.message.length, 0) + (prices ? 160 : 0);
  // Longer combined text needs more time to cross the screen at a steady pace.
  const duration = Math.max(18, Math.min(90, textLength * 0.18));

  return (
    <div className={classes.outer}>
      {isNew && (
        <div className={classes.callout} aria-hidden="true">
          New announcement — tap to read
        </div>
      )}
      <div
        className={classes.wrap}
        role={hasBroadcasts ? 'button' : undefined}
        tabIndex={hasBroadcasts ? 0 : undefined}
        style={{ cursor: hasBroadcasts ? 'pointer' : 'default' }}
        onClick={handleOpen}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && handleOpen()}
      >
        <span className={classes.live}>
          <span className={classes.liveDot} />
          LIVE
        </span>
        <div className={classes.track}>
          <div className={classes.rail} style={{ animationDuration: `${duration}s` }}>
            <div className={classes.group}>{segments('a')}</div>
            <div className={classes.group} aria-hidden="true">
              {segments('b')}
            </div>
          </div>
        </div>
      </div>

      <Modal opened={opened} onClose={() => setOpened(false)} title="Announcements" size="lg">
        <Stack>
          {items.map((n) => (
            <Card key={n._id} withBorder radius="md" p="md">
              <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Title order={5}>{n.title}</Title>
                {n.eventDate && <Countdown target={n.eventDate} />}
              </Group>
              <Text mt={4} style={{ whiteSpace: 'pre-wrap' }}>
                {n.message}
              </Text>
              {n.eventDate && (
                <Text mt={6} size="xs" c="dimmed">
                  Target date: {new Date(n.eventDate).toLocaleString()}
                </Text>
              )}
            </Card>
          ))}
        </Stack>
      </Modal>
    </div>
  );
}
