// Throwaway verification script for the 10-level plan: builds an 11-user sponsor chain
// (10 uplines + 1 depositor), gives each upline a different number of qualified direct
// referrals so some levels are open and some locked, simulates ROI days on a demo investment,
// and checks the LevelIncome records/wallet credits against what
// incomeService.distributeLevelIncome *should* produce with the live admin settings.
// It also checks that nothing is paid after levelIncomeDays.
// All demo data is deleted again in the finally block.
// Run with: node src/scripts/demoLevelIncomeCheck.js
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Wallet = require('../models/Wallet');
const Investment = require('../models/Investment');
const LevelIncome = require('../models/LevelIncome');
const Transaction = require('../models/Transaction');
const generateReferralCode = require('../utils/generateReferralCode');
const incomeService = require('../services/incomeService');

const TAG = 'DEMO_LEVEL_TEST';
const INVESTMENT_AMOUNT = 1000;
const ROI_PERCENTAGE = 0.5; // $5/day on $1000
// Qualified directs (on top of the chain link itself, which has no investment) per upline,
// L1 first. Mixed so both unlocked and locked levels are exercised.
const EXTRA_DIRECTS = [10, 10, 5, 5, 4, 10, 9, 10, 2, 10];

async function run() {
  await connectDB();

  const createdUserIds = [];
  const createdInvestmentIds = [];
  let n = 0;

  const makeUser = async (label, sponsor) => {
    n += 1;
    const user = await User.create({
      name: `${TAG}_${label}`,
      mobile: '9999999999',
      email: `${TAG.toLowerCase()}_${n}@example.com`,
      password: 'not-used',
      referralCode: generateReferralCode(),
      sponsor: sponsor ? sponsor._id : null,
      uplineChain: sponsor ? [sponsor._id, ...sponsor.uplineChain] : [],
      status: 'active',
    });
    await Wallet.create({ user: user._id });
    createdUserIds.push(user._id);
    return user;
  };

  const makeInvestment = async (user, amount) => {
    const inv = await Investment.create({
      user: user._id,
      package: new mongoose.Types.ObjectId(),
      deposit: new mongoose.Types.ObjectId(),
      amount,
      capAmount: amount * 2,
      activatedAt: new Date(),
      roiStartAt: new Date(Date.now() - 1000),
    });
    createdInvestmentIds.push(inv._id);
    return inv;
  };

  try {
    const settings = await incomeService.getSettings();
    console.log('Live settings in use:');
    console.log('  levelIncomePercentages:', settings.levelIncomePercentages.join(', '));
    console.log('  levelUnlockDirects:    ', settings.levelUnlockDirects.join(', '));
    console.log('  min direct investment: $' + settings.levelUnlockMinDirectInvestment);
    console.log('  levelIncomeDays:       ', settings.levelIncomeDays);

    // Chain top-down: L10 is the topmost sponsor, L1 is the depositor's direct sponsor.
    const leaders = {};
    let sponsor = null;
    for (let level = 10; level >= 1; level -= 1) {
      // eslint-disable-next-line no-await-in-loop
      sponsor = await makeUser(`L${level}`, sponsor);
      leaders[level] = sponsor;
    }
    const depositor = await makeUser('Depositor', leaders[1]);

    for (let level = 1; level <= 10; level += 1) {
      for (let k = 0; k < EXTRA_DIRECTS[level - 1]; k += 1) {
        // eslint-disable-next-line no-await-in-loop
        const direct = await makeUser(`L${level}_direct${k + 1}`, leaders[level]);
        // eslint-disable-next-line no-await-in-loop
        await makeInvestment(direct, settings.levelUnlockMinDirectInvestment);
      }
    }

    const investment = await makeInvestment(depositor, INVESTMENT_AMOUNT);
    const roiAmount = (INVESTMENT_AMOUNT * ROI_PERCENTAGE) / 100;
    console.log(`\nInvestment $${INVESTMENT_AMOUNT} at ${ROI_PERCENTAGE}%/day => ROI $${roiAmount}/day`);

    // Day 1
    investment.roiDaysCredited = 1;
    await incomeService.distributeLevelIncome(investment, roiAmount);

    console.log('\nLevel | Qualified directs | Unlocked | Expected | Actual | Wallet | Result');
    let allPass = true;
    for (let level = 1; level <= 10; level += 1) {
      const leader = leaders[level];
      // The chain link below each leader (or the depositor for L1) is also a direct; it only
      // counts as qualified for L1 (the depositor's $1000 investment).
      const qualified = EXTRA_DIRECTS[level - 1] + (level === 1 ? 1 : 0);
      const unlocked = qualified >= settings.levelUnlockDirects[level - 1];
      const expected = unlocked ? (roiAmount * settings.levelIncomePercentages[level - 1]) / 100 : 0;

      // eslint-disable-next-line no-await-in-loop
      const li = await LevelIncome.findOne({ user: leader._id, investment: investment._id });
      // eslint-disable-next-line no-await-in-loop
      const wallet = await Wallet.findOne({ user: leader._id });
      const actual = li ? li.amount : 0;
      const pass = Math.abs(actual - expected) < 1e-9 && Math.abs(wallet.levelBalance - expected) < 1e-9;
      if (!pass) allPass = false;
      console.log(
        `L${String(level).padEnd(4)} | ${String(qualified).padEnd(17)} | ${(unlocked ? 'yes' : 'no').padEnd(8)} | ` +
          `$${expected.toFixed(3).padEnd(7)} | $${actual.toFixed(3).padEnd(5)} | $${wallet.levelBalance
            .toFixed(3)
            .padEnd(5)} | ${pass ? 'PASS' : 'FAIL'}`
      );
    }

    // Last paid day, then the first day past the limit.
    const before = await LevelIncome.countDocuments({ investment: investment._id });
    investment.roiDaysCredited = settings.levelIncomeDays;
    await incomeService.distributeLevelIncome(investment, roiAmount);
    const atLimit = await LevelIncome.countDocuments({ investment: investment._id });
    investment.roiDaysCredited = settings.levelIncomeDays + 1;
    await incomeService.distributeLevelIncome(investment, roiAmount);
    const pastLimit = await LevelIncome.countDocuments({ investment: investment._id });
    const dayPass = atLimit === before * 2 && pastLimit === atLimit;
    if (!dayPass) allPass = false;
    console.log(
      `\nDay ${settings.levelIncomeDays} pays, day ${settings.levelIncomeDays + 1} pays nothing: ${dayPass ? 'PASS' : 'FAIL'}`
    );

    const l1Total = (roiAmount * settings.levelIncomePercentages[0] * settings.levelIncomeDays) / 100;
    console.log(`(L1 over the full ${settings.levelIncomeDays} days on this investment: $${l1Total.toFixed(2)})`);

    console.log(`\nOverall: ${allPass ? 'ALL CHECKS CORRECT' : 'MISMATCH FOUND'}`);
  } finally {
    await LevelIncome.deleteMany({ investment: { $in: createdInvestmentIds } });
    await Transaction.deleteMany({ user: { $in: createdUserIds } });
    await Investment.deleteMany({ _id: { $in: createdInvestmentIds } });
    await Wallet.deleteMany({ user: { $in: createdUserIds } });
    await User.deleteMany({ _id: { $in: createdUserIds } });
    console.log('\nDemo data cleaned up (no trace left in DB).');
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
