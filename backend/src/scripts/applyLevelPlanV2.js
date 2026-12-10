// One-time switch of the live DB to the 10-level income plan:
//   - Level %: 50 / 10 / 9 / 8 / 7 / 6 / 5 / 4 / 3 / 2 (of the downline's daily ROI)
//   - Unlock: 5 qualified directs (min $20 each) open Levels 1-5, 10 open Levels 6-10
//   - Duration: level income runs for each investment's first 100 ROI days
// Schema defaults only apply to brand-new documents, so the existing 'global' Setting keeps
// its old 5-level values until this pushes the new ones. It also removes the retired
// levelIncomeCaps / levelIncomeQualificationBusiness fields, and backfills
// Investment.roiDaysCredited from past ROI transactions so investments that are already
// running count their 100 days from their real start, not from today.
// Safe to run more than once.
// Run with: node src/scripts/applyLevelPlanV2.js
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Setting = require('../models/Setting');
const Investment = require('../models/Investment');
const Transaction = require('../models/Transaction');

async function run() {
  await connectDB();

  await Setting.collection.updateOne(
    { key: 'global' },
    {
      $set: {
        levelIncomePercentages: [50, 10, 9, 8, 7, 6, 5, 4, 3, 2],
        levelUnlockDirects: [5, 5, 5, 5, 5, 10, 10, 10, 10, 10],
        levelUnlockMinDirectInvestment: 20,
        levelIncomeDays: 100,
      },
      $unset: { levelIncomeCaps: '', levelIncomeQualificationBusiness: '' },
    },
    { upsert: true }
  );
  const settings = await Setting.findOne({ key: 'global' });
  console.log('levelIncomePercentages:', settings.levelIncomePercentages.join(', '));
  console.log('levelUnlockDirects:    ', settings.levelUnlockDirects.join(', '));
  console.log('min direct investment: $' + settings.levelUnlockMinDirectInvestment);
  console.log('levelIncomeDays:       ', settings.levelIncomeDays);

  const roiCounts = await Transaction.aggregate([
    { $match: { source: 'roi_payout', reference: { $ne: null } } },
    { $group: { _id: '$reference', days: { $sum: 1 } } },
  ]);
  const countMap = new Map(roiCounts.map((r) => [String(r._id), r.days]));

  const investments = await Investment.find().select('_id roiDaysCredited');
  const ops = investments
    .map((inv) => ({ inv, days: countMap.get(String(inv._id)) || 0 }))
    .filter(({ inv, days }) => inv.roiDaysCredited !== days)
    .map(({ inv, days }) => ({
      updateOne: { filter: { _id: inv._id }, update: { $set: { roiDaysCredited: days } } },
    }));
  if (ops.length) await Investment.bulkWrite(ops);
  console.log(`roiDaysCredited backfilled on ${ops.length} of ${investments.length} investments`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
