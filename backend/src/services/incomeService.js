const User = require('../models/User');
const Setting = require('../models/Setting');
const ReferralIncome = require('../models/ReferralIncome');
const LevelIncome = require('../models/LevelIncome');
const Investment = require('../models/Investment');
const walletService = require('./walletService');

async function getSettings() {
  let settings = await Setting.findOne({ key: 'global' });
  if (!settings) settings = await Setting.create({ key: 'global' });
  return settings;
}

// 5% instant bonus to the direct sponsor when a deposit is approved.
async function payReferralBonus(investment) {
  const settings = await getSettings();
  const user = await User.findById(investment.user);
  if (!user.sponsor) return;

  const amount = (investment.amount * settings.referralBonusPercentage) / 100;

  await ReferralIncome.create({
    user: user.sponsor,
    fromUser: user._id,
    investment: investment._id,
    investmentAmount: investment.amount,
    percentage: settings.referralBonusPercentage,
    amount,
  });

  await walletService.credit(
    user.sponsor,
    'referral',
    amount,
    'referral_bonus',
    investment._id,
    `5% referral bonus from ${user.name}'s deposit`
  );
}

// Below this, a level's share is economically meaningless (fractions of a cent).
const MIN_PAYABLE_AMOUNT = 0.01;

// Number of an upline's DIRECT referrals (sponsor === upline) who have at least one
// investment of minInvestment or more. These are the "qualified directs" that unlock levels.
async function countQualifiedDirects(uplineId, minInvestment) {
  const directs = await User.find({ sponsor: uplineId }).select('_id');
  if (directs.length === 0) return 0;
  const qualified = await Investment.distinct('user', {
    user: { $in: directs.map((d) => d._id) },
    amount: { $gte: minInvestment },
  });
  return qualified.length;
}

// Level N (1-based) is open once the upline has levelUnlockDirects[N-1] qualified directs.
function isLevelUnlocked(level, qualifiedDirects, settings) {
  const required = settings.levelUnlockDirects?.[level - 1];
  if (required === undefined || required === null) return false;
  return qualifiedDirects >= required;
}

// Everything the customer Team page needs to show which levels are open for this user.
async function getLevelPlanStatus(userId) {
  const settings = await getSettings();
  const qualifiedDirects = await countQualifiedDirects(userId, settings.levelUnlockMinDirectInvestment);
  const levels = settings.levelIncomePercentages.map((percentage, i) => ({
    level: i + 1,
    percentage,
    requiredDirects: settings.levelUnlockDirects?.[i] ?? null,
    unlocked: isLevelUnlocked(i + 1, qualifiedDirects, settings),
  }));
  return {
    qualifiedDirects,
    minDirectInvestment: settings.levelUnlockMinDirectInvestment,
    levelIncomeDays: settings.levelIncomeDays,
    unlockedLevels: levels.filter((l) => l.unlocked).length,
    levels,
  };
}

// Distributes level income up to 10 levels of the upline chain from a downline's daily ROI
// credit. Called by roiService.creditRoi right after it has incremented
// investment.roiDaysCredited, so that counter is the ROI day being paid (1, 2, 3, ...).
//
//  - Payout: each level earns a flat % of that day's ROI (levelIncomePercentages[level-1],
//    default 50/10/9/8/7/6/5/4/3/2 - not cascaded from the level above).
//  - Unlock: an upline only earns from level N if they currently have at least
//    levelUnlockDirects[N-1] direct referrals who each invested >= levelUnlockMinDirectInvestment
//    (default: 5 directs open L1-5, 10 directs open L6-10). Checked fresh on every payout, so
//    a level starts paying the day after it opens; missed days are not back-paid.
//  - Duration: level income on one investment runs for its first levelIncomeDays ROI days
//    (default 100) and then stops for every level. Example: a $1000 investment earning $5/day
//    pays its Level 1 sponsor 50% = $2.50/day for 100 days = $250.
async function distributeLevelIncome(investment, roiAmount) {
  const settings = await getSettings();
  if (!settings.levelDistributionEnabled) return;

  const roiDay = investment.roiDaysCredited || 0;
  if (roiDay < 1 || roiDay > settings.levelIncomeDays) return;

  const user = await User.findById(investment.user);
  if (!user) return;
  const levelCount = Math.min(user.uplineChain.length, settings.levelIncomePercentages.length);

  for (let i = 0; i < levelCount; i += 1) {
    const level = i + 1;
    const uplineId = user.uplineChain[i];

    const payoutPercentage = settings.levelIncomePercentages[i];
    const amount = (roiAmount * payoutPercentage) / 100;
    if (amount < MIN_PAYABLE_AMOUNT) continue; // eslint-disable-line no-continue

    // eslint-disable-next-line no-await-in-loop
    const qualifiedDirects = await countQualifiedDirects(uplineId, settings.levelUnlockMinDirectInvestment);
    if (!isLevelUnlocked(level, qualifiedDirects, settings)) continue; // eslint-disable-line no-continue

    // eslint-disable-next-line no-await-in-loop
    await LevelIncome.create({
      user: uplineId,
      fromUser: user._id,
      investment: investment._id,
      level,
      roiDay,
      roiAmount,
      percentage: payoutPercentage,
      amount,
    });

    // eslint-disable-next-line no-await-in-loop
    await walletService.credit(
      uplineId,
      'level',
      amount,
      'level_income',
      investment._id,
      `Level ${level} income from ${user.name}'s ROI (day ${roiDay}/${settings.levelIncomeDays})`
    );
  }
}

module.exports = {
  getSettings,
  payReferralBonus,
  distributeLevelIncome,
  countQualifiedDirects,
  isLevelUnlocked,
  getLevelPlanStatus,
};
