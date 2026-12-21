import type { PricePoint } from '../types/market'

/**
 * Largest-Triangle-Three-Buckets downsampling.
 * Reduces a long price series to `threshold` points while keeping its visual
 * shape (peaks and dips survive, unlike naive "take every Nth point").
 * Used on the server so the browser receives ~240 points instead of ~8,700.
 */
export function downsample(data: readonly PricePoint[], threshold: number): PricePoint[] {
  const n = data.length
  if (threshold >= n || threshold < 3) return data.slice()

  const sampled: PricePoint[] = [data[0]!]
  const every = (n - 2) / (threshold - 2)
  let a = 0

  for (let i = 0; i < threshold - 2; i++) {
    // Average point of the next bucket
    const avgStart = Math.floor((i + 1) * every) + 1
    const avgEnd = Math.min(Math.floor((i + 2) * every) + 1, n)
    let avgT = 0
    let avgP = 0
    for (let j = avgStart; j < avgEnd; j++) {
      avgT += data[j]!.t
      avgP += data[j]!.p
    }
    const len = Math.max(1, avgEnd - avgStart)
    avgT /= len
    avgP /= len

    // Pick the point in the current bucket forming the largest triangle
    const rangeStart = Math.floor(i * every) + 1
    const rangeEnd = Math.floor((i + 1) * every) + 1
    const pa = data[a]!
    let maxArea = -1
    let next = rangeStart
    for (let j = rangeStart; j < rangeEnd; j++) {
      const pj = data[j]!
      const area = Math.abs((pa.t - avgT) * (pj.p - pa.p) - (pa.t - pj.t) * (avgP - pa.p))
      if (area > maxArea) {
        maxArea = area
        next = j
      }
    }
    sampled.push(data[next]!)
    a = next
  }

  sampled.push(data[n - 1]!)
  return sampled
}

export interface ChartPadding {
  top: number
  right: number
  bottom: number
  left: number
}

export interface ChartGeometry {
  linePath: string
  areaPath: string
  coords: { x: number, y: number }[]
  min: number
  max: number
  toX: (t: number) => number
  toY: (p: number) => number
}

const round = (n: number) => Math.round(n * 100) / 100

/** Turns a price series into SVG path strings for a line + filled area chart. */
export function buildChartGeometry(
  points: readonly PricePoint[],
  options: { width: number, height: number, padding?: Partial<ChartPadding> },
): ChartGeometry {
  const pad: ChartPadding = { top: 4, right: 4, bottom: 4, left: 4, ...options.padding }
  const { width, height } = options

  if (points.length === 0) {
    return { linePath: '', areaPath: '', coords: [], min: 0, max: 0, toX: () => pad.left, toY: () => height - pad.bottom }
  }

  let min = Infinity
  let max = -Infinity
  for (const { p } of points) {
    if (p < min) min = p
    if (p > max) max = p
  }
  if (min === max) {
    // Flat line: give it some vertical room so it renders in the middle
    const delta = Math.abs(min) * 0.01 || 1
    min -= delta
    max += delta
  }

  const minT = points[0]!.t
  const maxT = points[points.length - 1]!.t
  const spanT = maxT - minT || 1
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const toX = (t: number) => pad.left + ((t - minT) / spanT) * innerW
  const toY = (p: number) => pad.top + (1 - (p - min) / (max - min)) * innerH

  const coords = points.map(pt => ({ x: round(toX(pt.t)), y: round(toY(pt.p)) }))
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ')
  const baseY = round(height - pad.bottom)
  const first = coords[0]!
  const last = coords[coords.length - 1]!
  const areaPath = `${linePath} L${last.x},${baseY} L${first.x},${baseY} Z`

  return { linePath, areaPath, coords, min, max, toX, toY }
}

/** Index of the coordinate closest to `x` (coords sorted by x). Binary search: O(log n). */
export function nearestIndex(coords: readonly { x: number }[], x: number): number {
  if (coords.length === 0) return -1
  let lo = 0
  let hi = coords.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (coords[mid]!.x < x) lo = mid + 1
    else hi = mid
  }
  if (lo > 0 && Math.abs(coords[lo - 1]!.x - x) <= Math.abs(coords[lo]!.x - x)) return lo - 1
  return lo
}

/**
 * "Nice" axis values (steps of 1, 2 or 5 x 10^n) between min and max,
 * aiming for about `count` ticks (same rounding rule as d3's tickIncrement).
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || count < 1) return []
  if (min === max) return [min]
  const rawStep = (max - min) / count
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const error = rawStep / magnitude
  const nice = error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.SQRT2 ? 2 : 1
  const step = nice * magnitude
  const start = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let v = start; v <= max + step * 1e-9; v += step) {
    ticks.push(Number(v.toPrecision(12)))
  }
  return ticks
}
