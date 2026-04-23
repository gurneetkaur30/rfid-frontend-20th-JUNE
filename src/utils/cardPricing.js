// normalizeReferenceDigits keeps only numeric characters.
//
// We use this everywhere a payment reference or transaction ID is entered
// so the validation rules stay consistent across admin, manager,
// quick recharge, and refund flows.
export const normalizeReferenceDigits = (value) => String(value || '').replace(/\D/g, '');

// A valid UPI reference / card transaction ID must always be exactly 12 digits.
export const hasValid12DigitReference = (value) => normalizeReferenceDigits(value).length === 12;

// calculateBonusFromSettings is the single source of truth for promotional bonus logic.
//
// How it works:
// 1. Convert the paid amount into a number
// 2. Sort rules so the most specific / highest starting slab is evaluated first
// 3. Find the first rule whose amount range contains the paid amount
// 4. Apply either a fixed bonus or percentage bonus
// 5. Return both the bonus and the final token value to add on the card
//
// This helper is shared by:
// - New card registration
// - Manual recharge/add tokens
// - Quick recharge cards popup
// - Bulk recharge flows
export const calculateBonusFromSettings = (inputAmount, settings) => {
  const amount = parseInt(inputAmount, 10) || 0;

  // Rules are sorted so higher/later slabs win first.
  // If two rules have the same minAmount, the narrower one is preferred.
  const sortedRules = [...(settings?.bonusRules || [])].sort((a, b) => {
    const minDiff = (b.minAmount || 0) - (a.minAmount || 0);
    if (minDiff !== 0) return minDiff;
    return (a.maxAmount || Number.MAX_SAFE_INTEGER) - (b.maxAmount || Number.MAX_SAFE_INTEGER);
  });

  // A rule matches when:
  // - amount >= minAmount
  // - and amount <= maxAmount (if maxAmount exists)
  const rule = sortedRules.find((item) => {
    const minAmount = parseInt(item.minAmount, 10) || 0;
    const maxAmount = item.maxAmount === '' || item.maxAmount == null
      ? null
      : parseInt(item.maxAmount, 10) || null;
    return amount >= minAmount && (maxAmount == null || amount <= maxAmount);
  }) || null;

  let bonus = 0;
  if (rule) {
    // FIXED means "always add X tokens"
    if (rule.bonusType === 'FIXED') {
      bonus = parseInt(rule.bonusValue, 10) || 0;
    // PERCENTAGE means "add X% of the paid amount"
    } else if (rule.bonusType === 'PERCENTAGE') {
      bonus = Math.floor(amount * ((parseInt(rule.bonusValue, 10) || 0) / 100));
    }
  }

  // Returning the matched rule is useful for receipts, logs, and debugging.
  return {
    amount,
    bonus,
    finalBalance: amount + bonus,
    rule
  };
};
