/**
 * Number / date formatting helpers. Intl formatters are expensive to create,
 * so they are cached by their options.
 */

const formatterCache = new Map<string, Intl.NumberFormat>()

function numberFormat(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options)
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', options)
    formatterCache.set(key, formatter)
  }
  return formatter
}

function isValid(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export const EMPTY = '—'

/**
 * How many decimals a price needs to stay readable:
 * $46,387.00, $0.7770, $0.0000123
 */
export function priceDecimals(value: number): number {
  const abs = Math.abs(value)
  if (abs === 0 || abs >= 1) return 2
  if (abs >= 0.01) return 4
  // Keep ~3 significant digits for micro-priced tokens
  return Math.min(10, Math.ceil(-Math.log10(abs)) + 2)
}

export function formatPrice(value: number | null | undefined, currency = 'USD'): string {
  if (!isValid(value)) return EMPTY
  const digits = priceDecimals(value)
  return numberFormat({
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatCurrency(value: number | null | undefined, currency = 'USD'): string {
  if (!isValid(value)) return EMPTY
  return numberFormat({ style: 'currency', currency, maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(value)
}

/** $1.23T, $456.7B, $12.3M */
export function formatCompactCurrency(value: number | null | undefined, currency = 'USD'): string {
  if (!isValid(value)) return EMPTY
  return numberFormat({ style: 'currency', currency, notation: 'compact', maximumFractionDigits: 2 }).format(value)
}

export function formatCompactNumber(value: number | null | undefined): string {
  if (!isValid(value)) return EMPTY
  return numberFormat({ notation: 'compact', maximumFractionDigits: 2 }).format(value)
}

export function formatNumber(value: number | null | undefined, maxFractionDigits = 2): string {
  if (!isValid(value)) return EMPTY
  return numberFormat({ maximumFractionDigits: maxFractionDigits }).format(value)
}

/** Coin quantities need more precision than fiat amounts */
export function formatQuantity(value: number | null | undefined): string {
  return formatNumber(value, 8)
}

export function formatPercent(
  value: number | null | undefined,
  { signed = true, digits = 2 }: { signed?: boolean, digits?: number } = {},
): string {
  if (!isValid(value)) return EMPTY
  const fixed = value.toFixed(digits)
  // Avoid "-0.00%"
  if (Number(fixed) === 0) return `${(0).toFixed(digits)}%`
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${fixed}%`
}

/** Signed fiat amount for P&L: +$1,234.50 / -$80.00 */
export function formatSignedCurrency(value: number | null | undefined, currency = 'USD'): string {
  if (!isValid(value)) return EMPTY
  const formatted = formatCurrency(Math.abs(value), currency)
  if (Math.abs(value) < 0.005) return formatted
  return `${value > 0 ? '+' : '-'}${formatted}`
}

export function formatDate(
  input: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' },
): string {
  if (input == null) return EMPTY
  const date = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(date.getTime())) return EMPTY
  return new Intl.DateTimeFormat('en-US', options).format(date)
}

/** "just now", "42s ago", "5m ago", "3h ago", "2d ago" */
export function formatRelativeTime(from: number, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - from) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** Local date as YYYY-MM-DD (value format of <input type="date">) */
export function toDateInputValue(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
