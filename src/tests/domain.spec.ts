import { describe, expect, it } from 'vitest'
import { evaluateClosingWarning } from '../domain/closingWarning'
import { findNearbyBikeStations, findNearestMrtStation } from '../domain/nearbyTransit'
import { validateTripFilter } from '../domain/reportValidation'
import type { BikeStationRecord, MrtStationRecord, WeeklySchedule } from '../domain/types'

const TPML_SCHEDULE: WeeklySchedule = {
  weekday: { open: '08:30', close: '21:00' },
  sunMon: { open: '09:00', close: '17:00' },
}

describe('ClosingWarning domain rules', () => {
  it('returns none when intended stay comfortably fits before closing', () => {
    // 2026-12-16 (Wed) 14:00 Taipei (+08:00)
    const now = new Date('2026-12-16T14:00:00+08:00')
    const result = evaluateClosingWarning(TPML_SCHEDULE, 2, now)
    expect(result.severity).toBe('none')
    expect(result.closeTimeLabel).toBe('21:00')
  })

  it('warns without hiding when intended stay exceeds closing time', () => {
    // 2026-12-16 (Wed) 19:30 Taipei (+08:00), staying 3 hours past 21:00
    const now = new Date('2026-12-16T19:30:00+08:00')
    const result = evaluateClosingWarning(TPML_SCHEDULE, 3, now)
    expect(result.severity).toBe('exceeds-stay')
    expect(result.message).toContain('21:00')
  })

  it('triggers closing-soon within 45 minutes of closing', () => {
    // 2026-12-16 (Wed) 20:30 Taipei (+08:00)
    const now = new Date('2026-12-16T20:30:00+08:00')
    const result = evaluateClosingWarning(TPML_SCHEDULE, 1, now)
    expect(result.severity).toBe('closing-soon')
    expect(result.message).toContain('30 分鐘')
  })

  it('marks Sunday after 17:00 as closed while keeping schedule visible', () => {
    // 2026-12-20 (Sun) 17:30 Taipei (+08:00)
    const now = new Date('2026-12-20T17:30:00+08:00')
    const result = evaluateClosingWarning(TPML_SCHEDULE, 2, now)
    expect(result.severity).toBe('closed')
    expect(result.closeTimeLabel).toBe('17:00')
  })
})

describe('Nearby transit calculations', () => {
  const sampleBikes: BikeStationRecord[] = [
    {
      sno: '1',
      sna: 'YouBike2.0_大安森林公園南側',
      sarea: '大安區',
      ar: '建國南路二段',
      mday: '2026-12-16 14:55:00',
      totalDocks: 30,
      availableRentBikes: 10,
      availableReturnDocks: 20,
      lat: 25.0294,
      lng: 121.5359,
    },
    {
      sno: '2',
      sna: 'YouBike2.0_建國和平路口',
      sarea: '大安區',
      ar: '和平東路二段',
      mday: '2026-12-16 14:55:00',
      totalDocks: 20,
      availableRentBikes: 19,
      availableReturnDocks: 1,
      lat: 25.0272,
      lng: 121.5364,
    },
    {
      sno: '3',
      sna: 'YouBike2.0_遠方站點',
      sarea: '北投區',
      ar: '稻香路',
      mday: '2026-12-16 14:55:00',
      totalDocks: 20,
      availableRentBikes: 5,
      availableReturnDocks: 15,
      lat: 25.1407,
      lng: 121.4979,
    },
  ]

  const sampleMrt: MrtStationRecord[] = [
    { id: 'R05', name: '大安森林公園', lines: ['R'], lat: 25.03329, lng: 121.53495 },
    { id: 'BR08', name: '科技大樓', lines: ['BR'], lat: 25.02612, lng: 121.54344 },
  ]

  it('lists nearby YouBike stations individually within 5-minute walk sorted by distance', () => {
    const nearby = findNearbyBikeStations({ lat: 25.02914, lng: 121.53564 }, sampleBikes, 5, 5)
    expect(nearby).toHaveLength(2)
    expect(nearby[0].name).toBe('大安森林公園南側')
    expect(nearby[0].returnDocks).toBe(20)
    expect(nearby[1].returnDocks).toBe(1)
    expect(nearby[0].distanceMeters).toBeLessThan(nearby[1].distanceMeters)
  })

  it('finds the nearest MRT station with walking time', () => {
    const nearest = findNearestMrtStation({ lat: 25.02914, lng: 121.53564 }, sampleMrt)
    expect(nearest?.name).toBe('大安森林公園')
    expect(nearest?.walkingMinutes).toBeGreaterThanOrEqual(1)
  })
})

describe('TripFilter validation', () => {
  it('rejects intendedHours outside 0.5–8 range and oversized keywords', () => {
    const invalid = validateTripFilter({
      keyword: 'a'.repeat(45),
      district: '全部行政區',
      intendedHours: 12,
      transitPreference: 'youbike',
      spotScope: 'all',
      onlyLiveSeats: false,
    })
    expect(invalid.valid).toBe(false)
    expect(invalid.errors.intendedHours).toBeDefined()
    expect(invalid.errors.keyword).toBeDefined()
  })
})
