import libraryBranchesRaw from '../data/libraryBranches.json'
// shortcut: official closed dates end at 2027-12-31, add 2028 from tpml.gov.taipei (開館資訊) when published
import libraryClosedDates from '../data/libraryClosedDates.json'
import mockCommunitySpotsRaw from '../data/mockCommunitySpots.json'
import mrtStationsRaw from '../data/mrtStations.json'
import fallbackSnapshotRaw from '../data/fallbackSnapshot.json'
import type {
  BikeStationRecord,
  CrowdLevel,
  DataMode,
  LibraryAreaSeat,
  MrtStationRecord,
  ReadingSpot,
  WeeklySchedule,
} from '../domain/types'

interface RawLibraryBranch {
  id: string
  branchKey: string
  name: string
  district: string
  address: string
  lat: number
  lng: number
  hasLiveSeatFeed: boolean
  studyAreaIds?: number[]
  features: string[]
  schedule: WeeklySchedule
}

interface RawMockCommunitySpot {
  id: string
  name: string
  district: string
  address: string
  lat: number
  lng: number
  features: string[]
  priceHint: string
  schedule: WeeklySchedule
  initialCrowdLevel: CrowdLevel
  initialReportNote: string
  initialReportOffsetMinutes: number
}

interface RawYouBikeUpstream {
  sno: string
  sna: string
  sarea: string
  ar: string
  act: string
  mday: string
  Quantity: number
  available_rent_bikes: number
  available_return_bikes: number
  latitude: number
  longitude: number
}

interface FallbackSnapshot {
  capturedAt: string
  sourceNote: string
  areas: LibraryAreaSeat[]
  stations: BikeStationRecord[]
}

export interface LiveFeedResult {
  areas: LibraryAreaSeat[]
  stations: BikeStationRecord[]
  dataMode: Exclude<DataMode, 'mock'>
  seatsLive: boolean
  youbikeLive: boolean
  fetchedAt: string
  sourceLabel: string
  warningMessage: string | null
}

const CACHE_TTL_MS = 60_000
const REQUEST_TIMEOUT_MS = 8_000

let memoryCache: { expiresAt: number; data: LiveFeedResult } | null = null

export function clearAdapterCache(): void {
  memoryCache = null
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.toLowerCase().includes('json')) {
      throw new Error(`上游回傳非 JSON 格式（${contentType || 'unknown'}）`)
    }
    return (await res.json()) as T
  } finally {
    window.clearTimeout(timer)
  }
}

function normalizeYouBikePayload(payload: unknown): BikeStationRecord[] {
  if (payload && typeof payload === 'object' && 'stations' in payload) {
    const wrapped = payload as { stations?: BikeStationRecord[] }
    if (Array.isArray(wrapped.stations)) {
      return wrapped.stations
    }
  }
  if (Array.isArray(payload)) {
    return (payload as RawYouBikeUpstream[])
      .filter((s) => s.act === '1' && Number.isFinite(s.latitude) && Number.isFinite(s.longitude))
      .map((s) => ({
        sno: s.sno,
        sna: s.sna,
        sarea: s.sarea,
        ar: s.ar,
        mday: s.mday,
        totalDocks: s.Quantity,
        availableRentBikes: s.available_rent_bikes,
        availableReturnDocks: s.available_return_bikes,
        lat: s.latitude,
        lng: s.longitude,
      }))
  }
  throw new Error('Unexpected YouBike payload schema')
}

function normalizeSeatsPayload(payload: unknown): { areas: LibraryAreaSeat[]; fetchedAt: string } {
  if (payload && typeof payload === 'object' && 'areas' in payload) {
    const wrapped = payload as { areas?: LibraryAreaSeat[]; fetchedAt?: string }
    if (Array.isArray(wrapped.areas)) {
      return {
        areas: wrapped.areas,
        fetchedAt: wrapped.fetchedAt ?? new Date().toISOString(),
      }
    }
  }
  if (Array.isArray(payload)) {
    return {
      areas: payload as LibraryAreaSeat[],
      fetchedAt: new Date().toISOString(),
    }
  }
  throw new Error('Unexpected TPML seats payload schema')
}

function resolveEndpoints(): { seatsUrl: string; youbikeUrl: string; sourceLabel: string } | null {
  const proxyBase = (import.meta.env.VITE_API_PROXY_BASE as string | undefined)
    ?.trim()
    .replace(/\/+$/, '')
  if (proxyBase) {
    return {
      seatsUrl: `${proxyBase}/api/seats`,
      youbikeUrl: `${proxyBase}/api/youbike`,
      sourceLabel: '即時公開資料（經 Cloudflare Worker 60 秒快取代理）',
    }
  }
  if (import.meta.env.DEV) {
    return {
      seatsUrl: '/dev-proxy/tpml-seats',
      youbikeUrl: '/dev-proxy/youbike',
      sourceLabel: '即時公開資料（經本機 Vite Dev Proxy 直連臺北市開放資料）',
    }
  }
  return null
}

function formatRejectionReason(reason: unknown): string {
  return reason instanceof Error ? reason.message : '網路連線失敗'
}

export async function fetchOpenDataFeed(options?: {
  forceRefresh?: boolean
  simulateFailure?: boolean
}): Promise<LiveFeedResult> {
  const snapshot = fallbackSnapshotRaw as FallbackSnapshot

  if (options?.simulateFailure) {
    return {
      areas: snapshot.areas,
      stations: snapshot.stations,
      dataMode: 'fallback',
      seatsLive: false,
      youbikeLive: false,
      fetchedAt: snapshot.capturedAt,
      sourceLabel: '離線 Fallback 快照（已啟用異常模擬）',
      warningMessage:
        '目前處於「模擬即時 API 逾時／故障」狀態，系統已自動降級為內建台北公開資料快照，點擊「重新連線」即可回復即時資料。',
    }
  }

  if (!options?.forceRefresh && memoryCache && Date.now() < memoryCache.expiresAt) {
    return memoryCache.data
  }

  const endpoints = resolveEndpoints()
  if (!endpoints) {
    return {
      areas: snapshot.areas,
      stations: snapshot.stations,
      dataMode: 'fallback',
      seatsLive: false,
      youbikeLive: false,
      fetchedAt: snapshot.capturedAt,
      sourceLabel: '內建公開資料快照（尚未設定 Cloudflare Worker 代理網址）',
      warningMessage:
        '靜態網頁尚未綁定 VITE_API_PROXY_BASE，已自動載入臺北市公開資料內建快照（仍保留真實座標與最後更新時間）。',
    }
  }

  // Partial graceful degradation: allow YouBike & TPML seats to degrade independently
  const [seatsOutcome, youbikeOutcome] = await Promise.allSettled([
    fetchJsonWithTimeout<unknown>(endpoints.seatsUrl).then(normalizeSeatsPayload),
    fetchJsonWithTimeout<unknown>(endpoints.youbikeUrl).then(normalizeYouBikePayload),
  ])

  const seatsLive = seatsOutcome.status === 'fulfilled'
  const youbikeLive = youbikeOutcome.status === 'fulfilled'

  const areas = seatsLive ? seatsOutcome.value.areas : snapshot.areas
  const stations = youbikeLive ? youbikeOutcome.value : snapshot.stations

  if (seatsLive && youbikeLive) {
    const result: LiveFeedResult = {
      areas,
      stations,
      dataMode: 'live',
      seatsLive: true,
      youbikeLive: true,
      fetchedAt: seatsOutcome.value.fetchedAt,
      sourceLabel: endpoints.sourceLabel,
      warningMessage: null,
    }
    memoryCache = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: result,
    }
    return result
  }

  if (seatsLive || youbikeLive) {
    const livePart = seatsLive ? '北市圖即時座位' : 'YouBike 2.0 即時空柱'
    const fallbackPart = seatsLive ? 'YouBike 2.0 站點' : '北市圖即時座位'
    const failedReason = seatsLive
      ? formatRejectionReason((youbikeOutcome as PromiseRejectedResult).reason)
      : formatRejectionReason((seatsOutcome as PromiseRejectedResult).reason)

    return {
      areas,
      stations,
      dataMode: 'live',
      seatsLive,
      youbikeLive,
      fetchedAt: seatsLive ? seatsOutcome.value.fetchedAt : snapshot.capturedAt,
      sourceLabel: `部分即時連線（${livePart}即時；${fallbackPart}使用快照）`,
      warningMessage: `${fallbackPart}暫時無法連線（${failedReason}），已局部降級為內建快照；${livePart}仍維持即時資料。`,
    }
  }

  const seatsReason = formatRejectionReason((seatsOutcome as PromiseRejectedResult).reason)
  return {
    areas: snapshot.areas,
    stations: snapshot.stations,
    dataMode: 'fallback',
    seatsLive: false,
    youbikeLive: false,
    fetchedAt: snapshot.capturedAt,
    sourceLabel: '離線 Fallback 快照（即時 API 暫時無法連線）',
    warningMessage: `無法取得即時公開資料（${seatsReason}），已自動切換為內建台北開放資料快照，可點擊「重新連線」再試一次。`,
  }
}

export function getMrtStations(): MrtStationRecord[] {
  return mrtStationsRaw as MrtStationRecord[]
}

export function buildReadingSpots(feed: LiveFeedResult, now: Date = new Date()): ReadingSpot[] {
  const branches = libraryBranchesRaw as RawLibraryBranch[]
  const mockSpots = mockCommunitySpotsRaw as RawMockCommunitySpot[]

  const areasByBranch = new Map<string, LibraryAreaSeat[]>()
  for (const area of feed.areas) {
    const list = areasByBranch.get(area.branchName) ?? []
    list.push(area)
    areasByBranch.set(area.branchName, list)
  }

  const librarySpots: ReadingSpot[] = branches.map((b) => {
    const branchAreas = areasByBranch.get(b.branchKey) ?? []
    // Totals count study seats only, not discussion rooms, AV booths or PC desks
    const studyAreas = branchAreas.filter((a) => b.studyAreaIds?.includes(a.areaId))
    const hasFeed = b.hasLiveSeatFeed && studyAreas.length > 0
    const freeCount = hasFeed ? studyAreas.reduce((sum, a) => sum + a.freeCount, 0) : null
    const totalCount = hasFeed ? studyAreas.reduce((sum, a) => sum + a.totalCount, 0) : null

    return {
      id: b.id,
      branchKey: b.branchKey,
      name: b.name,
      district: b.district,
      address: b.address,
      lat: b.lat,
      lng: b.lng,
      sourceType: 'official-library',
      hasLiveSeatFeed: hasFeed,
      features: b.features,
      schedule: { ...b.schedule, closedDates: libraryClosedDates },
      seatAvailability: {
        kind: hasFeed ? 'official-live' : 'crowd-only',
        freeCount,
        totalCount,
        areas: branchAreas,
        latestCrowdLevel: null,
        updatedAt: hasFeed ? feed.fetchedAt : null,
        dataMode: hasFeed ? (feed.seatsLive ? 'live' : 'fallback') : 'live',
      },
      crowdReports: [],
    }
  })

  const communitySpots: ReadingSpot[] = mockSpots.map((m) => {
    const initialReportedAt = new Date(
      now.getTime() - m.initialReportOffsetMinutes * 60_000,
    ).toISOString()

    return {
      id: m.id,
      name: m.name,
      district: m.district,
      address: m.address,
      lat: m.lat,
      lng: m.lng,
      sourceType: 'mock-community',
      hasLiveSeatFeed: false,
      features: m.features,
      priceHint: m.priceHint,
      schedule: m.schedule,
      seatAvailability: {
        kind: 'crowd-only',
        freeCount: null,
        totalCount: null,
        areas: [],
        latestCrowdLevel: m.initialCrowdLevel,
        updatedAt: initialReportedAt,
        dataMode: 'mock',
      },
      crowdReports: [
        {
          id: `seed-${m.id}`,
          spotId: m.id,
          crowdLevel: m.initialCrowdLevel,
          note: m.initialReportNote,
          reportedAt: initialReportedAt,
          isDemoEntry: true,
        },
      ],
    }
  })

  return [...librarySpots, ...communitySpots]
}
