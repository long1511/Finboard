import { describe, expect, it } from 'vitest'
import { buildChartGeometry, downsample, nearestIndex, niceTicks } from '#shared/utils/chart'

const series = (n: number) => Array.from({ length: n }, (_, i) => ({ t: i * 1000, p: Math.sin(i / 10) * 100 + 200 }))

describe('downsample (LTTB)', () => {
  it('returns a copy when the series is already small enough', () => {
    const data = series(10)
    const out = downsample(data, 20)
    expect(out).toEqual(data)
    expect(out).not.toBe(data)
  })

  it('reduces to exactly `threshold` points and keeps first and last', () => {
    const data = series(1000)
    const out = downsample(data, 100)
    expect(out).toHaveLength(100)
    expect(out[0]).toBe(data[0])
    expect(out[99]).toBe(data[999])
  })

  it('preserves a single extreme spike', () => {
    const data = series(500)
    data[250] = { t: 250_000, p: 10_000 }
    expect(downsample(data, 50).some(p => p.p === 10_000)).toBe(true)
  })

  it('keeps timestamps in ascending order', () => {
    const out = downsample(series(800), 60)
    for (let i = 1; i < out.length; i++) expect(out[i]!.t).toBeGreaterThan(out[i - 1]!.t)
  })
})

describe('buildChartGeometry', () => {
  it('maps the min price to the bottom and the max to the top', () => {
    const g = buildChartGeometry(
      [{ t: 0, p: 10 }, { t: 1, p: 20 }],
      { width: 100, height: 50, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    )
    expect(g.coords).toEqual([{ x: 0, y: 50 }, { x: 100, y: 0 }])
    expect(g.linePath).toBe('M0,50 L100,0')
    expect(g.areaPath).toBe('M0,50 L100,0 L100,50 L0,50 Z')
  })

  it('centres a flat line instead of dividing by zero', () => {
    const g = buildChartGeometry([{ t: 0, p: 5 }, { t: 1, p: 5 }], { width: 100, height: 40, padding: { top: 0, bottom: 0 } })
    expect(g.coords[0]!.y).toBe(20)
  })

  it('returns empty paths for no data', () => {
    expect(buildChartGeometry([], { width: 100, height: 40 }).linePath).toBe('')
  })
})

describe('nearestIndex', () => {
  const coords = [{ x: 0 }, { x: 10 }, { x: 20 }, { x: 30 }]
  it.each([
    [-5, 0],
    [4, 0],
    [6, 1],
    [21, 2],
    [100, 3],
  ])('x=%i -> %i', (x, expected) => {
    expect(nearestIndex(coords, x)).toBe(expected)
  })

  it('returns -1 for an empty list', () => {
    expect(nearestIndex([], 5)).toBe(-1)
  })
})

describe('niceTicks', () => {
  it('produces round numbers inside the range', () => {
    expect(niceTicks(0, 100, 4)).toEqual([0, 20, 40, 60, 80, 100])
    expect(niceTicks(0, 100, 2)).toEqual([0, 50, 100])
    expect(niceTicks(43_120, 47_880, 4)).toEqual([44_000, 45_000, 46_000, 47_000])
  })

  it('handles small values', () => {
    expect(niceTicks(0.0012, 0.0019, 3)).toEqual([0.0012, 0.0014, 0.0016, 0.0018])
  })
})
