export interface MoneyCurrency {
  readonly code: string;
  readonly minorUnits: number;
}

export const MAX_MINOR_AMOUNT = 1_000_000_000_000_000;
export const MAX_QUANTITY = 999_999_999.999;

const MAX_MINOR = BigInt(MAX_MINOR_AMOUNT);
const QUANTITY_SCALE = 1000n;
const BPS_SCALE = 10_000n;
const QUANTITY_PATTERN = /^(\d{1,9})(?:\.(\d{1,3}))?$/;
const MONEY_PATTERN = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/;

export class MoneyRangeError extends RangeError {
  override readonly name = "MoneyRangeError";
}

const quantityThousandths = (q: number | string): bigint | null => {
  let text: string;
  if (typeof q === "number") {
    if (!Number.isFinite(q) || q <= 0 || q > MAX_QUANTITY) return null;
    text = q.toFixed(3);
    if (Number(text) !== q) return null;
  } else {
    text = q;
  }
  const match = QUANTITY_PATTERN.exec(text);
  if (!match) return null;
  const [, whole = "", fraction = ""] = match;
  const thousandths = BigInt(whole) * QUANTITY_SCALE + BigInt(fraction.padEnd(3, "0"));
  return thousandths > 0n ? thousandths : null;
};

const toBig = (amount: number): bigint => {
  if (!Number.isSafeInteger(amount)) throw new MoneyRangeError("Amount must be an integer");
  return checked(BigInt(amount));
};

const toMinor = (value: bigint): number => Number(checked(value));

const checked = (value: bigint): bigint => {
  if (value > MAX_MINOR || value < -MAX_MINOR) {
    throw new MoneyRangeError(`Amount exceeds ${MAX_MINOR_AMOUNT} minor units`);
  }
  return value;
};

export const roundHalfEven = (numerator: bigint, denominator: bigint): bigint => {
  if (denominator === 0n) throw new MoneyRangeError("Division by zero");
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  let quotient = n / d;
  const twiceRemainder = (n % d) * 2n;
  if (twiceRemainder > d || (twiceRemainder === d && quotient % 2n === 1n)) quotient += 1n;
  return negative ? -quotient : quotient;
};

export const isValidQuantity = (q: number | string): boolean => quantityThousandths(q) !== null;

export const parseQuantity = (q: number | string): bigint => {
  const thousandths = quantityThousandths(q);
  if (thousandths === null) {
    throw new MoneyRangeError(
      `Quantity must be > 0, at most ${MAX_QUANTITY}, with at most 3 decimals`,
    );
  }
  return thousandths;
};

export const lineAmount = (unitAmount: number, quantity: number | string): number =>
  toMinor(roundHalfEven(toBig(unitAmount) * parseQuantity(quantity), QUANTITY_SCALE));

export const applyRateBps = (amount: number, bps: number): number => {
  if (!Number.isSafeInteger(bps)) throw new MoneyRangeError("Rate must be integer basis points");
  return toMinor(roundHalfEven(toBig(amount) * BigInt(bps), BPS_SCALE));
};

export const sumMinor = (amounts: readonly number[]): number =>
  toMinor(amounts.reduce((total, amount) => total + toBig(amount), 0n));

interface ChangedAmount {
  readonly amount: number;
  readonly isRounded: boolean;
}

/** Keeps the amount as typed when its currency changes: 500.00 becomes 500, not 50,000. */
export const changeMinorUnits = (amount: number, from: number, to: number): ChangedAmount => {
  const numerator = toBig(amount) * 10n ** BigInt(to);
  const denominator = 10n ** BigInt(from);
  return {
    amount: toMinor(roundHalfEven(numerator, denominator)),
    isRounded: numerator % denominator !== 0n,
  };
};

const toDecimalText = (amount: number, minorUnits: number): string => {
  const minor = toBig(amount);
  const negative = minor < 0n;
  const padded = (negative ? -minor : minor).toString().padStart(minorUnits + 1, "0");
  const whole = padded.slice(0, padded.length - minorUnits);
  const decimal = minorUnits === 0 ? whole : `${whole}.${padded.slice(-minorUnits)}`;
  return negative ? `-${decimal}` : decimal;
};

export const toMoneyInput = (amount: number, minorUnits: number): string => {
  const [whole = "", ...fraction] = toDecimalText(amount, minorUnits).split(".");
  return [whole.replace(/\B(?=(?:\d{3})+$)/g, ","), ...fraction].join(".");
};

export const parseMoney = (text: string, minorUnits: number): number | null => {
  const match = MONEY_PATTERN.exec(text.trim());
  if (!match) return null;
  const [, whole = "", fraction = ""] = match;
  if (fraction.length > minorUnits) return null;
  const minor = BigInt(whole.replaceAll(",", "") + fraction.padEnd(minorUnits, "0"));
  return minor > MAX_MINOR ? null : Number(minor);
};

export const formatMoney = (amount: number, currency: MoneyCurrency, locale = "en"): string =>
  // Intl formats decimal strings exactly; a float could drift.
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency.code,
    minimumFractionDigits: currency.minorUnits,
    maximumFractionDigits: currency.minorUnits,
  }).format(toDecimalText(amount, currency.minorUnits) as Intl.StringNumericLiteral);
