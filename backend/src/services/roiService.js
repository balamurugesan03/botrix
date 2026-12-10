const Investment = require('../models/Investment');
const RoiRate = require('../models/RoiRate');
const walletService = require('./walletService');
const incomeService = require('./incomeService');
const { dateKey } = require('../utils/payoutCutoff');

// Anchored to IST (see utils/payoutCutoff.js) rather than host-local/UTC, so "today" for
// ROI rate lookup and same-day crediting matches what the admin means by "today" regardless
// of the server's OS timezone - this was the same class of bug fixed for the payout cutoff.
function todayKey(date = new Date()) {
  return dateKey(date);
}

function isSameDay(a, b) {
  return todayKey(new Date(a)) === todayKey(new Date(b));
}

// Credits one day's ROI to a single investment at the given rate: wallet credit, cap/close
// handling, and the resulting level income. Returns the credited amount, or null if there
// was nothing left to credit (already at cap). Callers are responsible for the same-day
// dedupe check (isSameDay against lastRoiCreditedAt) before calling this.
async function creditRoi(investment, rate, now = new Date()) {
  let roiAmount = (investment.amount * rate.percentage) / 100;
  const remainingToCap = investment.capAmount - investment.totalReturned;
  if (roiAmount >= remainingToCap) {
    roiAmount = remainingToCap;
  }
  if (roiAmount <= 0) return null;

  await walletService.credit(
    investment.user,
    'roi',
    roiAmount,
    'roi_payout',
    investment._id,
    `Daily ROI (${rate.percentage}%) for investment ${investment._id}`
  );

  investment.totalReturned += roiAmount;
  investment.roiDaysCredited = (investment.roiDaysCredited || 0) + 1;
  investment.lastRoiCreditedAt = now;
  if (investment.totalReturned >= investment.capAmount) {
    investment.status = 'closed';
    investment.closedAt = now;
  }
  await investment.save();

  await incomeService.distributeLevelIncome(investment, roiAmount);
  return roiAmount;
}

// Runs once per day, after the admin-configured cut-off time (see jobs/roiCron.js). Credits
// ROI to every active investment that has passed its start delay and hasn't already been
// credited today, then caps/closes the investment once totalReturned reaches capAmount.
async function runDailyRoi() {
  const settings = await incomeService.getSettings();
  if (!settings.roiDistributionEnabled) {
    console.warn('ROI distribution is disabled in settings - skipping ROI run');
    return { credited: 0, skipped: true };
  }

  const now = new Date();
  let rate = await RoiRate.findOne({ date: todayKey(now) });
  if (!rate) {
    // No rate set for today - carry forward the most recent prior day's rate instead of
    // skipping the run, so a missed admin update doesn't silently stop ROI distribution.
    const previous = await RoiRate.findOne({ date: { $lt: todayKey(now) } }).sort('-date');
    if (!previous) {
      console.warn(`No ROI rate set for ${todayKey(now)} - skipping ROI run`);
      return { credited: 0 };
    }
    rate = await RoiRate.create({
      date: todayKey(now),
      percentage: previous.percentage,
      setBy: previous.setBy,
    });
  }

  // Freeze this rate for the rest of today's payout cycle the first time it's actually used,
  // so a later admin edit to "today's" rate (see settingController.setTodayRoiRate, which
  // refuses to edit a locked date) can't split one cycle across two different percentages.
  if (!rate.locked) {
    await RoiRate.updateOne({ _id: rate._id, locked: false }, { $set: { locked: true, lockedAt: now } });
  }

  const investments = await Investment.find({
    status: 'active',
    roiStartAt: { $lte: now },
  });

  let credited = 0;

  for (const investment of investments) {
    if (investment.lastRoiCreditedAt && isSameDay(investment.lastRoiCreditedAt, now)) {
      continue; // eslint-disable-line no-continue
    }

    const roiAmount = await creditRoi(investment, rate, now);
    if (roiAmount !== null) credited += 1;
  }

  return { credited };
}

module.exports = { runDailyRoi, todayKey };
