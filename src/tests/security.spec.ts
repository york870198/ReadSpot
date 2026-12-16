import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import {
  createSafePopupNode,
  MAX_REPORT_NOTE_LENGTH,
  sanitizePlainTextInput,
  validateCrowdReport,
} from '../domain/reportValidation'
import { useReadSpotStore } from '../stores/useReadSpotStore'
import type { ReadingSpot } from '../domain/types'

describe('Security defenses & input validation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('prevents XSS execution when rendering untrusted Crowd Report payloads into Leaflet popup DOM', () => {
    const xssPayload = '<img src=x onerror="alert(1)"><script>window.__pwned=true</script>'
    const mockSpot: ReadingSpot = {
      id: 'tpml-main',
      name: '總館 <b>test</b>',
      district: '大安區',
      address: '建國南路二段125號',
      lat: 25.02914,
      lng: 121.53564,
      sourceType: 'official-library',
      hasLiveSeatFeed: true,
      features: [],
      schedule: {
        weekday: { open: '08:30', close: '21:00' },
        sunMon: { open: '09:00', close: '17:00' },
      },
      seatAvailability: {
        kind: 'official-live',
        freeCount: 120,
        totalCount: 380,
        areas: [],
        latestCrowdLevel: 'moderate',
        updatedAt: '2026-12-16T07:00:00.000Z',
        dataMode: 'live',
      },
      crowdReports: [
        {
          id: 'demo-1',
          spotId: 'tpml-main',
          crowdLevel: 'crowded',
          note: xssPayload,
          reportedAt: '2026-12-16T07:01:00.000Z',
          isDemoEntry: true,
        },
      ],
    }

    const popupNode = createSafePopupNode(mockSpot, '剩餘 120 席')

    // Zero injected script/img/bold elements in the DOM tree
    expect(popupNode.querySelector('script')).toBeNull()
    expect(popupNode.querySelector('img')).toBeNull()
    expect(popupNode.querySelector('b')).toBeNull()
    // Original characters stay safely escaped as inert text
    expect(popupNode.textContent).toContain(xssPayload)
  })

  it('strips ASCII control characters and enforces Crowd Report validation + cooldown', () => {
    const cleaned = sanitizePlainTextInput('插座區滿了\u0000\u001B   請換樓層')
    expect(cleaned).toBe('插座區滿了 請換樓層')

    const missingLevel = validateCrowdReport({ crowdLevel: '', note: '測試' })
    expect(missingLevel.valid).toBe(false)
    expect(missingLevel.errors.crowdLevel).toBeDefined()

    const tooLong = validateCrowdReport({
      crowdLevel: 'quiet',
      note: '讀'.repeat(MAX_REPORT_NOTE_LENGTH + 1),
    })
    expect(tooLong.valid).toBe(false)
    expect(tooLong.errors.note).toBeDefined()

    const throttled = validateCrowdReport(
      { crowdLevel: 'quiet', note: '很安靜' },
      { lastSubmittedAtMs: 10_000, nowMs: 12_000 },
    )
    expect(throttled.valid).toBe(false)
    expect(throttled.errors.cooldown).toBeDefined()
  })

  it('degrades cleanly to fallback snapshot on simulated API failure and supports demo Crowd Reports on all spots', async () => {
    const store = useReadSpotStore()
    await store.toggleSimulateFailure(true)

    expect(store.dataMode).toBe('fallback')
    expect(store.warningMessage).toContain('模擬即時 API')
    expect(store.spots.length).toBeGreaterThanOrEqual(17)

    // Submit Crowd Report on an official live-tracked library (all spots supported)
    const res = store.submitCrowdReport('tpml-main', {
      crowdLevel: 'moderate',
      note: '3F 插座區已滿，9F 還有位子',
    })
    expect(res.valid).toBe(true)

    const updatedMain = store.enrichedSpots.find((e) => e.spot.id === 'tpml-main')
    expect(updatedMain?.spot.crowdReports[0]?.note).toBe('3F 插座區已滿，9F 還有位子')
    expect(updatedMain?.spot.crowdReports[0]?.isDemoEntry).toBe(true)
  })
})
