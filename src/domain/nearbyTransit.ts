import type {
  BikeStationRecord,
  MrtStationRecord,
  NearbyBikeStation,
  NearestMrtStation,
} from './types'

const EARTH_RADIUS_METERS = 6371000
// Realistic urban walking pace in Taipei (~75 m/min including crosswalks)
const WALKING_METERS_PER_MINUTE = 75

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function estimateWalkingMinutes(distanceMeters: number): number {
  return Math.max(1, Math.ceil(distanceMeters / WALKING_METERS_PER_MINUTE))
}

export function normalizeYouBikeName(rawName: string): string {
  return rawName.replace(/^YouBike2\.0_/, '').trim()
}

export function findNearbyBikeStations(
  spotCoords: { lat: number; lng: number },
  stations: BikeStationRecord[],
  maxWalkingMinutes = 5,
  limit = 5,
): NearbyBikeStation[] {
  const maxDistance = maxWalkingMinutes * WALKING_METERS_PER_MINUTE

  const enriched = stations
    .map((station) => {
      const distanceMeters = calculateDistanceMeters(
        spotCoords.lat,
        spotCoords.lng,
        station.lat,
        station.lng,
      )
      return {
        sno: station.sno,
        name: normalizeYouBikeName(station.sna),
        address: station.ar,
        distanceMeters,
        walkingMinutes: estimateWalkingMinutes(distanceMeters),
        returnDocks: station.availableReturnDocks,
        rentBikes: station.availableRentBikes,
        totalDocks: station.totalDocks,
        updatedAt: station.mday,
      }
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters)

  const withinWalkingRange = enriched.filter((s) => s.distanceMeters <= maxDistance)
  if (withinWalkingRange.length > 0) {
    return withinWalkingRange.slice(0, limit)
  }

  // Fallback to closest 2 stations within 700m if none within 5 min
  return enriched.filter((s) => s.distanceMeters <= 700).slice(0, 2)
}

export function findNearestMrtStation(
  spotCoords: { lat: number; lng: number },
  mrtStations: MrtStationRecord[],
): NearestMrtStation | null {
  if (mrtStations.length === 0) return null

  let best: NearestMrtStation | null = null
  for (const station of mrtStations) {
    const distanceMeters = calculateDistanceMeters(
      spotCoords.lat,
      spotCoords.lng,
      station.lat,
      station.lng,
    )
    if (!best || distanceMeters < best.distanceMeters) {
      best = {
        id: station.id,
        name: station.name,
        lines: station.lines,
        distanceMeters,
        walkingMinutes: estimateWalkingMinutes(distanceMeters),
      }
    }
  }
  return best
}
