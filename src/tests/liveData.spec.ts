import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { clearAdapterCache } from '../adapters/openDataAdapter'
import SpotCardList from '../components/SpotCardList.vue'
import SpotMap from '../components/SpotMap.vue'
import snapshot from '../data/fallbackSnapshot.json'
import { useReadSpotStore } from '../stores/useReadSpotStore'

const MAIN = { lat: 25.02914, lng: 121.53564 }

// 7 stations about 11 m apart, all within a 5-minute walk of the main library, 10 free docks each
const stations = Array.from({ length: 7 }, (_, i) => ({
  sno: String(i),
  sna: `YouBike2.0_測試站${i}`,
  sarea: '大安區',
  ar: '測試路',
  mday: '2026-12-16 18:00:00',
  totalDocks: 20,
  availableRentBikes: 10,
  availableReturnDocks: 10,
  lat: MAIN.lat + i * 0.0001,
  lng: MAIN.lng,
}))

const LIVE_FETCHED_AT = '2026-12-16T10:00:00.000Z'

function stubFeeds(options: { seatsDown?: boolean; gate?: Promise<void> } = {}): void {
  vi.stubGlobal('fetch', async (url: string) => {
    await options.gate
    const isSeats = url.includes('seats')
    if (isSeats && options.seatsDown) return new Response('down', { status: 500 })
    return Response.json(
      isSeats ? { areas: snapshot.areas, fetchedAt: LIVE_FETCHED_AT } : { stations },
    )
  })
}

function getSpot(id: string) {
  return useReadSpotStore().enrichedSpots.find((e) => e.spot.id === id)!
}

describe('live data flow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    clearAdapterCache()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('labels snapshot seats with the snapshot time when only the seats API is down', async () => {
    stubFeeds({ seatsDown: true })
    const store = useReadSpotStore()
    await store.loadData()

    const main = getSpot('tpml-main')
    expect(main.spot.seatAvailability.updatedAt).toBe(snapshot.capturedAt)

    const card = mount(SpotCardList, {
      props: { items: [main], selectedSpotId: null, isLoading: false },
    })
    expect(card.text()).toContain('快照空位')
    expect(card.text()).not.toContain('即時空位')
  })

  it('counts study seats only and return docks of every station in walking range', async () => {
    stubFeeds()
    await useReadSpotStore().loadData()

    const main = getSpot('tpml-main')
    const studyRooms = snapshot.areas.filter((a) => [3210, 3211].includes(a.areaId))
    expect(main.spot.seatAvailability.freeCount).toBe(
      studyRooms.reduce((sum, a) => sum + a.freeCount, 0),
    )
    expect(main.spot.seatAvailability.updatedAt).toBe(LIVE_FETCHED_AT)
    expect(main.totalNearbyReturnDocks).toBe(70)
  })

  it('matches every live branch to its study areas', async () => {
    stubFeeds()
    const store = useReadSpotStore()
    await store.loadData()
    expect(store.enrichedSpots.filter((e) => e.spot.hasLiveSeatFeed)).toHaveLength(6)
  })

  it.each([
    ['tpml-guangci', '廣慈/奉天宮'],
    ['tpml-daoxiang', '新北投'],
    ['tpml-daan', '麟光'],
    ['mock-songshan-cypress', '松山機場'],
  ])('finds the real nearest MRT station for %s', async (id, station) => {
    stubFeeds()
    await useReadSpotStore().loadData()
    expect(getSpot(id).nearestMrtStation?.name).toBe(station)
  })

  it('ignores a slow earlier response after the user switches to simulated failure', async () => {
    let release = () => {}
    stubFeeds({ gate: new Promise((resolve) => (release = resolve)) })
    const store = useReadSpotStore()

    const slowLoad = store.loadData()
    await store.toggleSimulateFailure(true)
    release()
    await slowLoad

    expect(store.dataMode).toBe('fallback')
    expect(store.isLoading).toBe(false)
  })

  it('updates closing notices as time passes without redrawing an open map popup', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-16T18:00:00+08:00'))
    stubFeeds()
    const store = useReadSpotStore()
    await store.loadData()
    expect(getSpot('tpml-main').closingWarning.severity).toBe('none')

    const map = mount(SpotMap, {
      props: { items: store.filteredSpots, selectedSpotId: null },
      attachTo: document.body,
    })
    await map.setProps({ selectedSpotId: 'tpml-main' })
    const popup = map.find('.readspot-popup').element

    vi.setSystemTime(new Date('2026-12-16T21:30:00+08:00'))
    store.updateNow()
    await map.setProps({ items: store.filteredSpots })

    expect(getSpot('tpml-main').closingWarning.severity).toBe('closed')
    expect(map.find('.readspot-popup').element).toBe(popup)
    map.unmount()
  })

  it('shows libraries, but not community spots, as closed on official closed days', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // First Thursday of the month; 00:30 in Taipei is still the previous day in UTC
    vi.setSystemTime(new Date('2027-01-07T00:30:00+08:00'))
    stubFeeds()
    const store = useReadSpotStore()
    await store.loadData()
    expect(getSpot('tpml-main').closingWarning.message).toContain('今日休館')

    vi.setSystemTime(new Date('2027-01-07T14:00:00+08:00'))
    store.updateNow()
    expect(getSpot('tpml-main').closingWarning.severity).toBe('closed')
    expect(getSpot('mock-daan-cedar').closingWarning.severity).toBe('none')

    vi.setSystemTime(new Date('2027-01-08T14:00:00+08:00'))
    store.updateNow()
    expect(getSpot('tpml-main').closingWarning.severity).toBe('none')
  })
})
