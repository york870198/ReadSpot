export type ReadingSpotSource = 'official-library' | 'mock-community'
export type CrowdLevel = 'quiet' | 'moderate' | 'crowded'
export type TransitPreference = 'any' | 'youbike' | 'mrt'
export type DataMode = 'live' | 'fallback' | 'mock'

export interface OperatingWindow {
  open: string // HH:mm
  close: string // HH:mm
}

export interface WeeklySchedule {
  weekday: OperatingWindow // Tue - Sat
  sunMon: OperatingWindow // Sun - Mon
  closedDates?: string[] // YYYY-MM-DD, Taipei time
}

export interface LibraryAreaSeat {
  areaId: number
  branchName: string
  floorName: string
  areaName: string
  freeCount: number
  totalCount: number
}

export interface SeatAvailability {
  kind: 'official-live' | 'crowd-only'
  freeCount: number | null
  totalCount: number | null
  areas: LibraryAreaSeat[]
  latestCrowdLevel: CrowdLevel | null
  updatedAt: string | null
  dataMode: DataMode
}

export interface ClosingWarning {
  severity: 'none' | 'closing-soon' | 'exceeds-stay' | 'closed'
  openTimeLabel: string | null // null when closed all day
  closeTimeLabel: string | null
  message: string
}

export interface CrowdReport {
  id: string
  spotId: string
  crowdLevel: CrowdLevel
  note: string
  reportedAt: string
  isDemoEntry: true
}

export interface ReadingSpot {
  id: string
  branchKey?: string
  name: string
  district: string
  address: string
  lat: number
  lng: number
  sourceType: ReadingSpotSource
  hasLiveSeatFeed: boolean
  features: string[]
  priceHint?: string
  schedule: WeeklySchedule
  seatAvailability: SeatAvailability
  crowdReports: CrowdReport[]
}

export interface BikeStationRecord {
  sno: string
  sna: string
  sarea: string
  ar: string
  mday: string
  totalDocks: number
  availableRentBikes: number
  availableReturnDocks: number
  lat: number
  lng: number
}

export interface NearbyBikeStation {
  sno: string
  name: string
  address: string
  distanceMeters: number
  walkingMinutes: number
  returnDocks: number
  rentBikes: number
  totalDocks: number
  updatedAt: string
}

export interface MrtStationRecord {
  id: string
  name: string
  lines: string[]
  lat: number
  lng: number
}

export interface NearestMrtStation {
  id: string
  name: string
  lines: string[]
  distanceMeters: number
  walkingMinutes: number
}

export interface TripFilter {
  keyword: string
  district: string
  intendedHours: number
  transitPreference: TransitPreference
  spotScope: 'all' | ReadingSpotSource
  onlyLiveSeats: boolean
}

export interface TripFilterValidationResult {
  valid: boolean
  errors: {
    intendedHours?: string
    keyword?: string
  }
}

export interface CrowdReportInput {
  crowdLevel: CrowdLevel | ''
  note: string
}

export interface CrowdReportValidationResult {
  valid: boolean
  sanitizedNote: string
  errors: {
    crowdLevel?: string
    note?: string
    cooldown?: string
  }
}
