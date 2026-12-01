const exceptionalDigits: Partial<Record<string, number>> = {
  ADP: 0, BEF: 0, BIF: 0, BYB: 0, BYR: 0, CLP: 0, DJF: 0, ESP: 0, GNF: 0, GRD: 0,
  ISK: 0, ITL: 0, JPY: 0, KMF: 0, KRW: 0, LUF: 0, MGF: 0, PTE: 0, PYG: 0, ROL: 0,
  RWF: 0, TPE: 0, TRL: 0, UGX: 0, UYI: 0, VND: 0, VUV: 0, XAF: 0, XOF: 0, XPF: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
  CLF: 4,
};

// Use ISO 4217 minor units, not the display precision from Intl.NumberFormat.
export function currencyDigits(currency: string) {
  return exceptionalDigits[currency] ?? 2;
}

export function splitUnits(value: string, digits: number) {
  const parts = /^(\d{1,9})(?:\.(\d{1,4}))?$/.exec(value);
  const fraction = parts?.[2] ?? "";
  if (!parts || fraction.length > digits) return null;
  // The API permits at most 13 digits, within the safe integer range.
  return Number(parts[1] + fraction.padEnd(digits, "0"));
}

export function splitValue(units: number, digits: number, fixed = false) {
  if (digits === 0) return String(units);
  const text = String(units).padStart(digits + 1, "0");
  const value = `${text.slice(0, -digits)}.${text.slice(-digits)}`;
  return fixed ? value : value.replace(/0+$/, "").replace(/\.$/, "");
}

export function rescaleAmount(value: string, digits: number) {
  const trimmed = value.includes(".") ? value.replace(/0+$/, "").replace(/\.$/, "") : value;
  const units = splitUnits(trimmed, digits);
  return units === null ? value : splitValue(units, digits, true);
}

export function evenShare(total: number, count: number, index: number) {
  return Math.floor(total / count) + Number(index < total % count);
}
