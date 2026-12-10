import { useEffect, useState } from 'react';
import { Card, Title, NumberInput, TextInput, Button, Stack, SimpleGrid, Text, Switch, Group } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { getSettings, updateSettings } from '../../services/settingService';

export default function LevelSettingsPage() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    getSettings().then((res) => setSettings(res.settings));
  }, []);

  if (!settings) return null;

  const updateLevelPercentage = (index, value) => {
    const levelIncomePercentages = [...settings.levelIncomePercentages];
    levelIncomePercentages[index] = value;
    setSettings({ ...settings, levelIncomePercentages });
  };

  const updateLevelUnlock = (index, value) => {
    const levelUnlockDirects = [...settings.levelUnlockDirects];
    levelUnlockDirects[index] = value;
    setSettings({ ...settings, levelUnlockDirects });
  };

  const handleSave = async () => {
    try {
      await updateSettings({
        referralBonusPercentage: settings.referralBonusPercentage,
        levelIncomePercentages: settings.levelIncomePercentages,
        levelUnlockDirects: settings.levelUnlockDirects,
        levelUnlockMinDirectInvestment: settings.levelUnlockMinDirectInvestment,
        levelIncomeDays: settings.levelIncomeDays,
        investmentCapMultiplier: settings.investmentCapMultiplier,
        roiStartDelayHours: settings.roiStartDelayHours,
        companyWalletAddress: settings.companyWalletAddress,
        payoutCutoffTime: settings.payoutCutoffTime,
        roiDistributionEnabled: settings.roiDistributionEnabled,
        levelDistributionEnabled: settings.levelDistributionEnabled,
        incentiveDistributionEnabled: settings.incentiveDistributionEnabled,
        autoWithdrawalEnabled: settings.autoWithdrawalEnabled,
      });
      notifications.show({ title: 'Saved', message: 'Settings updated', color: 'green' });
    } catch (err) {
      notifications.show({ title: 'Error', message: err.response?.data?.message, color: 'red' });
    }
  };

  return (
    <Stack>
      <Title order={2}>Referral & Level Settings</Title>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Referral Bonus
        </Title>
        <Text size="sm" c="dimmed" mb="xs">
          Instant bonus paid to the direct sponsor when a deposit is approved. Default is 5%.
        </Text>
        <Group align="flex-end">
          <NumberInput
            label="Instant Referral Bonus %"
            value={settings.referralBonusPercentage}
            onChange={(v) => setSettings({ ...settings, referralBonusPercentage: v })}
            min={0}
            max={100}
            w={200}
          />
          <Button.Group>
            {[5, 10, 15].map((pct) => (
              <Button
                key={pct}
                variant={settings.referralBonusPercentage === pct ? 'filled' : 'default'}
                onClick={() => setSettings({ ...settings, referralBonusPercentage: pct })}
              >
                {pct}%
              </Button>
            ))}
          </Button.Group>
        </Group>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Level Income Percentages (of downline ROI)
        </Title>
        <Text size="sm" c="dimmed" mb="xs">
          Each level&apos;s flat daily share of the downline&apos;s ROI (level 1 = direct sponsor). Example: a
          $1000 investment earning $5/day pays Level 1 50% = $2.50/day.
        </Text>
        <SimpleGrid cols={{ base: 2, xs: 3, sm: 5 }}>
          {settings.levelIncomePercentages.map((pct, i) => (
            <NumberInput
              key={i}
              label={`Level ${i + 1}`}
              value={pct}
              onChange={(v) => updateLevelPercentage(i, v)}
              min={0}
              max={100}
            />
          ))}
        </SimpleGrid>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Level Unlock (qualified direct referrals required)
        </Title>
        <Text size="sm" c="dimmed" mb="xs">
          How many direct referrals an upline needs - each with at least the minimum investment below -
          before that level starts paying them. Default 2-step plan: 5 directs open Levels 1-5, 10 directs
          open Levels 6-10. Checked on every daily payout; a level pays from the day it opens (no back-pay).
        </Text>
        <SimpleGrid cols={{ base: 2, xs: 3, sm: 5 }}>
          {settings.levelUnlockDirects.map((count, i) => (
            <NumberInput
              key={i}
              label={`Level ${i + 1}`}
              value={count}
              onChange={(v) => updateLevelUnlock(i, v)}
              min={0}
              suffix=" directs"
            />
          ))}
        </SimpleGrid>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Level Income Qualification &amp; Duration
        </Title>
        <SimpleGrid cols={{ base: 1, sm: 2 }}>
          <NumberInput
            label="Minimum investment per qualified direct ($)"
            description="A direct referral only counts toward unlocking levels once they have invested at least this much."
            value={settings.levelUnlockMinDirectInvestment}
            onChange={(v) => setSettings({ ...settings, levelUnlockMinDirectInvestment: v })}
            min={0}
          />
          <NumberInput
            label="Level income duration (days)"
            description="Level income on each investment runs for its first N daily ROI payouts, then stops."
            value={settings.levelIncomeDays}
            onChange={(v) => setSettings({ ...settings, levelIncomeDays: v })}
            min={1}
          />
        </SimpleGrid>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Company Deposit Wallet
        </Title>
        <Text size="sm" c="dimmed" mb="xs">
          USDT (BEP20 - BNB Smart Chain) address shown to customers on the Deposit page. Deposit
          requests cannot be submitted until this is set.
        </Text>
        <TextInput
          label="Company Wallet Address"
          placeholder="0x..."
          value={settings.companyWalletAddress}
          onChange={(e) => setSettings({ ...settings, companyWalletAddress: e.currentTarget.value })}
        />
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Daily Payout Cut-Off Time
        </Title>
        <Text size="sm" c="dimmed" mb="xs">
          Withdrawal requests submitted before this time (server time) are eligible for today&apos;s
          payout cycle. Requests submitted after it are automatically queued for the next day&apos;s
          cycle.
        </Text>
        <TextInput
          label="Cut-Off Time"
          type="time"
          value={settings.payoutCutoffTime}
          onChange={(e) => setSettings({ ...settings, payoutCutoffTime: e.currentTarget.value })}
          w={200}
        />
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Investment Rules
        </Title>
        <SimpleGrid cols={2}>
          <NumberInput
            label="Investment Cap Multiplier (x capital)"
            value={settings.investmentCapMultiplier}
            onChange={(v) => setSettings({ ...settings, investmentCapMultiplier: v })}
            min={1}
          />
          <NumberInput
            label="ROI Start Delay (hours)"
            value={settings.roiStartDelayHours}
            onChange={(v) => setSettings({ ...settings, roiStartDelayHours: v })}
            min={0}
          />
        </SimpleGrid>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Distribution Controls
        </Title>
        <Text size="sm" c="dimmed" mb="sm">
          Temporarily pause a payout category without stopping the rest of the platform.
        </Text>
        <Group>
          <Switch
            label="ROI Distribution"
            checked={settings.roiDistributionEnabled}
            onChange={(e) => setSettings({ ...settings, roiDistributionEnabled: e.currentTarget.checked })}
          />
          <Switch
            label="Level Income Distribution"
            checked={settings.levelDistributionEnabled}
            onChange={(e) => setSettings({ ...settings, levelDistributionEnabled: e.currentTarget.checked })}
          />
          <Switch
            label="Monthly Incentive Distribution"
            checked={settings.incentiveDistributionEnabled}
            onChange={(e) => setSettings({ ...settings, incentiveDistributionEnabled: e.currentTarget.checked })}
          />
        </Group>
      </Card>

      <Card withBorder radius="md" p="md">
        <Title order={4} mb="sm">
          Daily Auto-Withdrawal
        </Title>
        <Text size="sm" c="dimmed" mb="sm">
          Once a day after the payout cut-off, each active customer's full Withdrawal Wallet balance is turned
          into a withdrawal to their saved withdrawal address. These appear under Withdrawals (marked "Auto") as
          Pending Approval for you to approve, send and mark paid. Customers without a saved address are skipped.
        </Text>
        <Switch
          label="Enable daily auto-withdrawal"
          checked={Boolean(settings.autoWithdrawalEnabled)}
          onChange={(e) => setSettings({ ...settings, autoWithdrawalEnabled: e.currentTarget.checked })}
        />
      </Card>

      <Button onClick={handleSave} w={200}>
        Save Settings
      </Button>
    </Stack>
  );
}
