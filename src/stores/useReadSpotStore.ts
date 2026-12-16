import { computed, ref, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import {
  buildReadingSpots,
  clearAdapterCache,
  fetchOpenDataFeed,
  getMrtStations,
} from '../adapters/openDataAdapter'
import { evaluateClosingWarning } from '../domain/closingWarning'
import { findNearbyBikeStations, findNearestMrtStation } from '../domain/nearbyTransit'
import {
  sanitizePlainTextInput,
  validateCrowdReport,
  validateTripFilter,
} from '../domain/reportValidation'
import type {
  BikeStationRecord,
  ClosingWarning,
  CrowdLevel,
  CrowdReport,
  CrowdReportInput,
  CrowdReportValidationResult,
  DataMode,
  NearbyBikeStation,
  NearestMrtStation,
  ReadingSpot,
  TripFilter,
  TripFilterValidationResult,
} from '../domain/types'

export interface EnrichedReadingSpot {
  spot: ReadingSpot
  closingWarning: ClosingWarning
  nearbyBikeStations: NearbyBikeStation[]
  nearestMrtStation: NearestMrtStation | null
  totalNearbyReturnDocks: number
}

const DEFAULT_FILTER: TripFilter = {
  keyword: '',
  district: '全部行政區',
  intendedHours: 2,
  transitPreference: 'youbike',
  spotScope: 'all',
  onlyLiveSeats: false,
}

export const useReadSpotStore = defineStore('readspot', () => {
  const spots = ref<ReadingSpot[]>([])
  const bikeStations = shallowRef<BikeStationRecord[]>([])
  const mrtStations = getMrtStations()

  const now = ref(new Date())
  let latestRequestId = 0

  const isLoading = ref(false)
  const dataMode = ref<Exclude<DataMode, 'mock'>>('live')
  const sourceLabel = ref('')
  const warningMessage = ref<string | null>(null)
  const lastFetchedAt = ref<string | null>(null)
  const simulateApiFailure = ref(false)

  const tripFilter = ref<TripFilter>({ ...DEFAULT_FILTER })
  const filterValidation = ref<TripFilterValidationResult>({ valid: true, errors: {} })

  const selectedSpotId = ref<string | null>(null)
  const lastReportSubmittedAtMs = ref<number | null>(null)
  const demoUserReportsBySpot = ref<Record<string, CrowdReport[]>>({})

  const districts = computed(() => {
    const set = new Set(spots.value.map((s) => s.district))
    return ['全部行政區', ...Array.from(set)]
  })

  // Kept apart from enrichedSpots so typing and the clock tick do not redo every distance
  const spotsWithTransit = computed(() =>
    spots.value.map((baseSpot) => {
      const userReports = demoUserReportsBySpot.value[baseSpot.id] ?? []
      const mergedReports = [...userReports, ...baseSpot.crowdReports]
      const latestCrowdLevel: CrowdLevel | null =
        mergedReports[0]?.crowdLevel ?? baseSpot.seatAvailability.latestCrowdLevel
      const updatedAt =
        baseSpot.seatAvailability.kind === 'official-live'
          ? baseSpot.seatAvailability.updatedAt
          : (mergedReports[0]?.reportedAt ?? baseSpot.seatAvailability.updatedAt)

      const spot: ReadingSpot = {
        ...baseSpot,
        crowdReports: mergedReports,
        seatAvailability: {
          ...baseSpot.seatAvailability,
          latestCrowdLevel,
          updatedAt,
        },
      }

      const nearbyBikeStations = findNearbyBikeStations(spot, bikeStations.value)
      const nearestMrtStation = findNearestMrtStation(spot, mrtStations)
      const totalNearbyReturnDocks = nearbyBikeStations.reduce((sum, s) => sum + s.returnDocks, 0)

      return { spot, nearbyBikeStations, nearestMrtStation, totalNearbyReturnDocks }
    }),
  )

  const enrichedSpots = computed<EnrichedReadingSpot[]>(() => {
    const hours = filterValidation.value.valid ? tripFilter.value.intendedHours : 2
    return spotsWithTransit.value.map((item) => ({
      ...item,
      closingWarning: evaluateClosingWarning(item.spot.schedule, hours, now.value),
    }))
  })

  const filteredSpots = computed<EnrichedReadingSpot[]>(() => {
    const f = tripFilter.value
    const cleanedKeyword = sanitizePlainTextInput(f.keyword).toLowerCase()

    const matched = enrichedSpots.value.filter((item) => {
      if (f.district !== '全部行政區' && item.spot.district !== f.district) {
        return false
      }
      if (f.spotScope !== 'all' && item.spot.sourceType !== f.spotScope) {
        return false
      }
      if (f.onlyLiveSeats && !item.spot.hasLiveSeatFeed) {
        return false
      }
      if (cleanedKeyword) {
        const haystack = [
          item.spot.name,
          item.spot.district,
          item.spot.address,
          ...item.spot.features,
          item.nearestMrtStation?.name ?? '',
        ]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(cleanedKeyword)) {
          return false
        }
      }
      return true
    })

    // Sort: prioritize official live seats with free counts, then transit preference
    return [...matched].sort((a, b) => {
      const aLive = a.spot.hasLiveSeatFeed ? 1 : 0
      const bLive = b.spot.hasLiveSeatFeed ? 1 : 0
      if (aLive !== bLive) return bLive - aLive

      if (f.transitPreference === 'youbike') {
        return b.totalNearbyReturnDocks - a.totalNearbyReturnDocks
      }
      if (f.transitPreference === 'mrt') {
        const aMin = a.nearestMrtStation?.walkingMinutes ?? 99
        const bMin = b.nearestMrtStation?.walkingMinutes ?? 99
        return aMin - bMin
      }
      return (b.spot.seatAvailability.freeCount ?? -1) - (a.spot.seatAvailability.freeCount ?? -1)
    })
  })

  const selectedEnrichedSpot = computed<EnrichedReadingSpot | null>(() => {
    if (!selectedSpotId.value) return null
    return enrichedSpots.value.find((item) => item.spot.id === selectedSpotId.value) ?? null
  })

  function updateNow(): void {
    now.value = new Date()
  }

  async function loadData(options?: { forceRefresh?: boolean }): Promise<void> {
    const requestId = ++latestRequestId
    isLoading.value = true
    try {
      const feed = await fetchOpenDataFeed({
        forceRefresh: options?.forceRefresh,
        simulateFailure: simulateApiFailure.value,
      })
      // A newer load has started: its result wins, whatever order the responses arrive in
      if (requestId !== latestRequestId) return

      updateNow()
      bikeStations.value = feed.stations
      spots.value = buildReadingSpots(feed)
      dataMode.value = feed.dataMode
      sourceLabel.value = feed.sourceLabel
      warningMessage.value = feed.warningMessage
      lastFetchedAt.value = feed.fetchedAt

      if (!selectedSpotId.value && spots.value.length > 0) {
        selectedSpotId.value = spots.value[0].id
      }
    } finally {
      if (requestId === latestRequestId) isLoading.value = false
    }
  }

  async function toggleSimulateFailure(enabled: boolean): Promise<void> {
    simulateApiFailure.value = enabled
    clearAdapterCache()
    await loadData({ forceRefresh: true })
  }

  async function retryLiveConnection(): Promise<void> {
    simulateApiFailure.value = false
    clearAdapterCache()
    await loadData({ forceRefresh: true })
  }

  function applyFilter(next: Partial<TripFilter>): TripFilterValidationResult {
    const candidate: TripFilter = { ...tripFilter.value, ...next }
    const result = validateTripFilter(candidate)
    filterValidation.value = result
    // Always keep user's typed values visible so they can see and correct validation errors
    tripFilter.value = candidate
    return result
  }

  function resetFilters(): void {
    tripFilter.value = { ...DEFAULT_FILTER }
    filterValidation.value = { valid: true, errors: {} }
  }

  function selectSpot(id: string | null): void {
    selectedSpotId.value = id
  }

  function submitCrowdReport(spotId: string, input: CrowdReportInput): CrowdReportValidationResult {
    const nowMs = Date.now()
    const validation = validateCrowdReport(input, {
      lastSubmittedAtMs: lastReportSubmittedAtMs.value,
      nowMs,
    })

    if (!validation.valid || !input.crowdLevel) {
      return validation
    }

    const report: CrowdReport = {
      id: `demo-${nowMs}`,
      spotId,
      crowdLevel: input.crowdLevel,
      note: validation.sanitizedNote,
      reportedAt: new Date(nowMs).toISOString(),
      isDemoEntry: true,
    }

    const existing = demoUserReportsBySpot.value[spotId] ?? []
    demoUserReportsBySpot.value = {
      ...demoUserReportsBySpot.value,
      [spotId]: [report, ...existing],
    }
    lastReportSubmittedAtMs.value = nowMs
    return validation
  }

  return {
    spots,
    bikeStations,
    isLoading,
    dataMode,
    sourceLabel,
    warningMessage,
    lastFetchedAt,
    simulateApiFailure,
    tripFilter,
    filterValidation,
    selectedSpotId,
    districts,
    enrichedSpots,
    filteredSpots,
    selectedEnrichedSpot,
    updateNow,
    loadData,
    toggleSimulateFailure,
    retryLiveConnection,
    applyFilter,
    resetFilters,
    selectSpot,
    submitCrowdReport,
  }
})
