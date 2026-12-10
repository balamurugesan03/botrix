const mongoose = require('mongoose');
const { Schema } = mongoose;

// Singleton document holding all admin-configurable business rules.
const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    referralBonusPercentage: { type: Number, default: 5 },
    // Level 1..10 daily payout, each a flat % of the downline's ROI (not cascaded from the
    // level above) - see incomeService.js.
    levelIncomePercentages: { type: [Number], default: [50, 10, 9, 8, 7, 6, 5, 4, 3, 2] },
    // Level 1..10 unlock rule: how many qualified direct referrals (each with at least
    // levelUnlockMinDirectInvestment invested) an upline needs before that level opens.
    // Default is the 2-step plan: 5 directs open Levels 1-5, 10 directs open Levels 6-10.
    levelUnlockDirects: { type: [Number], default: [5, 5, 5, 5, 5, 10, 10, 10, 10, 10] },
    levelUnlockMinDirectInvestment: { type: Number, default: 20 },
    // Level income on any one investment runs for its first N daily ROI payouts, then stops
    // for every level (the investor's own ROI is unaffected).
    levelIncomeDays: { type: Number, default: 100 },
    investmentCapMultiplier: { type: Number, default: 2 },
    roiStartDelayHours: { type: Number, default: 24 },
    monthlyIncentiveMinBusiness: { type: Number, default: 1000 },
    monthlyIncentivePercentage: { type: Number, default: 2 },
    companyWalletAddress: { type: String, default: '' },
    // 24h "HH:mm" in IST (see utils/payoutCutoff.js). Withdrawals requested after this time
    // each day are queued for the next day's payout cycle instead of today's, and it's also
    // when the daily ROI cron fires (see jobs/roiCron.js).
    payoutCutoffTime: { type: String, default: '03:00' },
    roiDistributionEnabled: { type: Boolean, default: true },
    levelDistributionEnabled: { type: Boolean, default: true },
    incentiveDistributionEnabled: { type: Boolean, default: true },
    // When on, each customer's full withdrawal-wallet balance is turned into a withdrawal to
    // their saved address once a day after the payout cut-off (see jobs/autoWithdrawalCron.js).
    // Off by default so switching it on in the live system is an explicit admin decision.
    autoWithdrawalEnabled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
