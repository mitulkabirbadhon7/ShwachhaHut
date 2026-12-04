import { normalizeDigits } from '../../auth/phone'

export const MAX_MOVEMENT_NOTE_LENGTH = 1000

const MAX_QUANTITY_WHOLE_DIGITS = 9
const MAX_QUANTITY_DECIMAL_PLACES = 3

/**
 * Parses a Bangla or English decimal quantity compatible with DECIMAL(12, 3) > 0.
 * Returns the canonical ASCII decimal string if valid, otherwise null.
 */
export function parsePositiveDecimalKg(raw: string): string | null {
  const normalized = normalizeDigits(raw).trim()
  if (!normalized) return null
  if (!/^(?:\d+)(?:\.\d{1,3})?$/.test(normalized)) {
    return null
  }
  const [wholePart = '', fracPart = ''] = normalized.split('.')
  const strippedWhole = wholePart.replace(/^0+/, '') || '0'
  if (strippedWhole.length > MAX_QUANTITY_WHOLE_DIGITS || fracPart.length > MAX_QUANTITY_DECIMAL_PLACES) {
    return null
  }
  const milliKg = toMilliKgBigInt(normalized)
  if (milliKg === null || milliKg <= 0n) {
    return null
  }
  return normalized
}

/**
 * Converts a non-negative ASCII decimal string (up to 3 decimal places) into exact BigInt milli-kg.
 */
export function toMilliKgBigInt(decimalStr: string | null | undefined): bigint | null {
  if (!decimalStr) return null
  const normalized = decimalStr.trim()
  if (!/^(?:\d+)(?:\.\d{1,3})?$/.test(normalized)) {
    return null
  }
  const [wholePart = '0', fracPart = ''] = normalized.split('.')
  const paddedFrac = fracPart.padEnd(3, '0')
  try {
    return BigInt(wholePart) * 1000n + BigInt(paddedFrac)
  } catch {
    return null
  }
}

export function formatMilliKg(milliKg: bigint): string {
  const negative = milliKg < 0n
  const abs = negative ? -milliKg : milliKg
  const whole = abs / 1000n
  const frac = (abs % 1000n).toString().padStart(3, '0')
  return `${negative ? '-' : ''}${whole.toString()}.${frac}`
}

export function resolveCropLabel(crop: string, t: (key: string) => string): string {
  const key = `pages.buyerStockDeclaration.crops.${crop}`
  const translated = t(key)
  return translated === key ? crop : translated
}

export function resolvePurposeLabel(purpose: string, t: (key: string) => string): string {
  const key = `pages.buyerStockDeclaration.purposes.${purpose}`
  const translated = t(key)
  return translated === key ? purpose : translated
}
