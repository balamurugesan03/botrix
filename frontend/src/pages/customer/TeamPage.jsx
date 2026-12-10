import { useEffect, useState } from 'react';
import {
  Card,
  Title,
  Table,
  Badge,
  Text,
  Stack,
  SimpleGrid,
  Tabs,
  Select,
  Group,
  Center,
  Progress,
} from '@mantine/core';
import { IconUsers, IconUserPlus, IconGitBranch, IconAward, IconInbox, IconLock, IconLockOpen } from '@tabler/icons-react';
import {
  getTeam,
  getReferralHistory,
  getLevelIncomeHistory,
  getIncentiveHistory,
} from '../../services/dashboardService';
import GlossyStatCard from '../../components/GlossyStatCard';

// Groups consecutive levels that share the same direct-referral requirement into steps,
// e.g. [5,5,5,5,5,10,10,10,10,10] -> Step 1 (L1-5, 5 directs), Step 2 (L6-10, 10 directs).
function groupSteps(levels) {
  const steps = [];
  levels.forEach((l) => {
    const last = steps[steps.length - 1];
    if (last && last.requiredDirects === l.requiredDirects) last.levels.push(l);
    else steps.push({ requiredDirects: l.requiredDirects, levels: [l] });
  });
  return steps;
}

function LevelPlanCard({ plan }) {
  const steps = groupSteps(plan.levels);
  const totalRequired = Math.max(...plan.levels.map((l) => l.requiredDirects || 0), 0);

  return (
    <Card withBorder radius="md" p="md">
      <Group justify="space-between" mb={4}>
        <Title order={4}>Level Income Unlock</Title>
        <Badge size="lg" color={plan.unlockedLevels > 0 ? 'green' : 'gray'} variant="light">
          {plan.unlockedLevels} / {plan.levels.length} levels open
        </Badge>
      </Group>
      <Text size="sm" c="dimmed" mb="sm">
        Direct referrals with at least ${plan.minDirectInvestment} invested unlock your levels. Level income is a
        share of your team&apos;s daily ROI, paid for {plan.levelIncomeDays} days on each investment.
      </Text>
      <Group justify="space-between" mb={4}>
        <Text size="sm" fw={500}>
          Qualified direct referrals: {plan.qualifiedDirects} / {totalRequired}
        </Text>
      </Group>
      <Progress
        value={totalRequired ? Math.min(100, (plan.qualifiedDirects / totalRequired) * 100) : 0}
        color="green"
        mb="md"
      />

      <SimpleGrid cols={{ base: 1, sm: steps.length > 1 ? 2 : 1 }}>
        {steps.map((step, i) => {
          const open = step.levels.every((l) => l.unlocked);
          const first = step.levels[0].level;
          const last = step.levels[step.levels.length - 1].level;
          const needed = Math.max(0, (step.requiredDirects || 0) - plan.qualifiedDirects);
          return (
            <Card key={first} withBorder radius="md" p="sm">
              <Group justify="space-between" mb="xs">
                <Text fw={600}>
                  Step {i + 1}: {step.requiredDirects} direct referrals
                </Text>
                <Badge
                  color={open ? 'green' : 'gray'}
                  leftSection={open ? <IconLockOpen size={12} /> : <IconLock size={12} />}
                >
                  {open ? 'Unlocked' : `${needed} more needed`}
                </Badge>
              </Group>
              <Text size="xs" c="dimmed" mb="xs">
                Opens Level {first} to Level {last}
              </Text>
              <Table withRowBorders={false} verticalSpacing={2}>
                <Table.Tbody>
                  {step.levels.map((l) => (
                    <Table.Tr key={l.level} style={{ opacity: l.unlocked ? 1 : 0.55 }}>
                      <Table.Td>Level {l.level}</Table.Td>
                      <Table.Td ta="right" fw={600}>
                        {l.percentage}%
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Card>
          );
        })}
      </SimpleGrid>
    </Card>
  );
}

function EmptyRow({ colSpan, text }) {
  return (
    <Table.Tr>
      <Table.Td colSpan={colSpan}>
        <Center py="lg">
          <Stack align="center" gap={4}>
            <IconInbox size={28} color="var(--mantine-color-gray-5)" />
            <Text c="dimmed" size="sm">
              {text}
            </Text>
          </Stack>
        </Center>
      </Table.Td>
    </Table.Tr>
  );
}

export default function TeamPage() {
  const [members, setMembers] = useState([]);
  const [totalTeamMembers, setTotalTeamMembers] = useState(0);
  const [levelCounts, setLevelCounts] = useState({});
  const [levelPlan, setLevelPlan] = useState(null);
  const [levelFilter, setLevelFilter] = useState(null);
  const [referralRecords, setReferralRecords] = useState([]);
  const [levelIncomeRecords, setLevelIncomeRecords] = useState([]);
  const [incentiveRecords, setIncentiveRecords] = useState([]);

  useEffect(() => {
    getTeam().then((res) => {
      setMembers(res.members);
      setTotalTeamMembers(res.totalTeamMembers);
      setLevelCounts(res.levelCounts);
      setLevelPlan(res.levelPlan);
    });
    getReferralHistory().then((res) => setReferralRecords(res.records));
    getLevelIncomeHistory().then((res) => setLevelIncomeRecords(res.records));
    getIncentiveHistory().then((res) => setIncentiveRecords(res.records));
  }, []);

  const levelNumbers = Object.keys(levelCounts).map(Number);
  const deeperLevelMembers = levelNumbers.filter((l) => l >= 2).reduce((sum, l) => sum + (levelCounts[l] || 0), 0);
  const maxLevel = levelNumbers.length ? Math.max(...levelNumbers) : 10;

  const filteredMembers = levelFilter ? members.filter((m) => String(m.level) === levelFilter) : members;

  return (
    <Stack>
      <Title order={2}>Team &amp; Levels</Title>

      <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }}>
        <GlossyStatCard label="Total Team Members" value={totalTeamMembers} color="indigo" icon={IconUsers} />
        <GlossyStatCard label="Direct Referrals (L1)" value={levelCounts[1] || 0} color="grape" icon={IconUserPlus} />
        <GlossyStatCard
          label={`Level 2-${maxLevel} Members`}
          value={deeperLevelMembers}
          color="teal"
          icon={IconGitBranch}
        />
        <GlossyStatCard
          label="Monthly Incentives Earned"
          value={incentiveRecords.length}
          color="orange"
          icon={IconAward}
        />
      </SimpleGrid>

      {levelPlan && <LevelPlanCard plan={levelPlan} />}

      <Tabs defaultValue="tree" keepMounted={false}>
        <Tabs.List>
          <Tabs.Tab value="tree">Referral Tree</Tabs.Tab>
          <Tabs.Tab value="level">Level Income History</Tabs.Tab>
          <Tabs.Tab value="referral">Referral History</Tabs.Tab>
          <Tabs.Tab value="incentive">Monthly Incentive History</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="tree" pt="md">
          <Card withBorder radius="md" p="md">
            <Group justify="space-between" mb="sm">
              <Text size="sm" c="dimmed">
                Every member in your downline, with the level they fall under relative to you. Level income is paid on
                levels 1-{maxLevel}.
              </Text>
              <Select
                placeholder="All levels"
                clearable
                value={levelFilter}
                onChange={setLevelFilter}
                data={levelNumbers.map((l) => ({ value: String(l), label: `Level ${l}` }))}
                w={160}
              />
            </Group>
            <Table.ScrollContainer minWidth={800}>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Level</Table.Th>
                  <Table.Th>Name</Table.Th>
                  <Table.Th>Email</Table.Th>
                  <Table.Th>Sponsor</Table.Th>
                  <Table.Th>Status</Table.Th>
                  <Table.Th>Total Invested</Table.Th>
                  <Table.Th>Joined</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filteredMembers.map((m) => (
                  <Table.Tr key={m._id}>
                    <Table.Td>
                      <Badge variant="light" color="indigo">
                        L{m.level}
                      </Badge>
                    </Table.Td>
                    <Table.Td>{m.name}</Table.Td>
                    <Table.Td>{m.email}</Table.Td>
                    <Table.Td>{m.sponsorName || '-'}</Table.Td>
                    <Table.Td>
                      <Badge color={m.status === 'active' ? 'green' : 'yellow'}>{m.status}</Badge>
                    </Table.Td>
                    <Table.Td>${m.totalInvested.toFixed(2)}</Table.Td>
                    <Table.Td>{new Date(m.createdAt).toLocaleDateString()}</Table.Td>
                  </Table.Tr>
                ))}
                {filteredMembers.length === 0 && <EmptyRow colSpan={7} text="No team members yet" />}
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="level" pt="md">
          <Card withBorder radius="md" p="md">
            <Table.ScrollContainer minWidth={700}>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Date</Table.Th>
                  <Table.Th>From</Table.Th>
                  <Table.Th>Level</Table.Th>
                  <Table.Th>ROI Amount</Table.Th>
                  <Table.Th>Percentage</Table.Th>
                  <Table.Th>Income</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {levelIncomeRecords.map((r) => (
                  <Table.Tr key={r._id}>
                    <Table.Td>{new Date(r.createdAt).toLocaleString()}</Table.Td>
                    <Table.Td>{r.fromUser?.name || '-'}</Table.Td>
                    <Table.Td>
                      <Badge variant="light" color="indigo">
                        L{r.level}
                      </Badge>
                    </Table.Td>
                    <Table.Td>${r.roiAmount.toFixed(2)}</Table.Td>
                    <Table.Td>{r.percentage}%</Table.Td>
                    <Table.Td>${r.amount.toFixed(2)}</Table.Td>
                  </Table.Tr>
                ))}
                {levelIncomeRecords.length === 0 && <EmptyRow colSpan={6} text="No level income yet" />}
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="referral" pt="md">
          <Card withBorder radius="md" p="md">
            <Table.ScrollContainer minWidth={700}>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Date</Table.Th>
                  <Table.Th>From</Table.Th>
                  <Table.Th>Investment Amount</Table.Th>
                  <Table.Th>Percentage</Table.Th>
                  <Table.Th>Bonus</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {referralRecords.map((r) => (
                  <Table.Tr key={r._id}>
                    <Table.Td>{new Date(r.createdAt).toLocaleString()}</Table.Td>
                    <Table.Td>{r.fromUser?.name || '-'}</Table.Td>
                    <Table.Td>${r.investmentAmount.toFixed(2)}</Table.Td>
                    <Table.Td>{r.percentage}%</Table.Td>
                    <Table.Td>${r.amount.toFixed(2)}</Table.Td>
                  </Table.Tr>
                ))}
                {referralRecords.length === 0 && <EmptyRow colSpan={5} text="No referral income yet" />}
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </Card>
        </Tabs.Panel>

        <Tabs.Panel value="incentive" pt="md">
          <Card withBorder radius="md" p="md">
            <Table.ScrollContainer minWidth={600}>
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Month</Table.Th>
                  <Table.Th>Direct Business</Table.Th>
                  <Table.Th>Percentage</Table.Th>
                  <Table.Th>Reward</Table.Th>
                  <Table.Th>Status</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {incentiveRecords.map((r) => (
                  <Table.Tr key={r._id}>
                    <Table.Td>{r.month}</Table.Td>
                    <Table.Td>${r.directBusiness.toFixed(2)}</Table.Td>
                    <Table.Td>{r.percentage}%</Table.Td>
                    <Table.Td>${r.rewardAmount.toFixed(2)}</Table.Td>
                    <Table.Td>
                      <Badge color={r.status === 'transferred' ? 'green' : 'yellow'}>{r.status}</Badge>
                    </Table.Td>
                  </Table.Tr>
                ))}
                {incentiveRecords.length === 0 && <EmptyRow colSpan={5} text="No monthly incentives yet" />}
              </Table.Tbody>
            </Table>
            </Table.ScrollContainer>
          </Card>
        </Tabs.Panel>
      </Tabs>
    </Stack>
  );
}
