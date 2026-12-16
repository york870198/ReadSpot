<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import L from 'leaflet'
import type { EnrichedReadingSpot } from '../stores/useReadSpotStore'
import { createSafePopupNode } from '../domain/reportValidation'
import { crowdLevelLabel } from '../utils/formatTime'

const props = defineProps<{
  items: EnrichedReadingSpot[]
  selectedSpotId: string | null
}>()

const emit = defineEmits<{
  select: [spotId: string]
}>()

const mapContainer = ref<HTMLElement | null>(null)
let map: L.Map | null = null
let markerLayer: L.LayerGroup | null = null
const markersById = new Map<string, L.CircleMarker>()

function buildSeatSummary(item: EnrichedReadingSpot): string {
  const { seatAvailability, sourceType } = item.spot
  if (seatAvailability.kind === 'official-live') {
    const label = seatAvailability.dataMode === 'fallback' ? '快照空位' : '即時空位'
    return `${label} ${seatAvailability.freeCount}/${seatAvailability.totalCount}`
  }
  const label = crowdLevelLabel(seatAvailability.latestCrowdLevel)
  return sourceType === 'mock-community' ? `模擬測試點 · ${label}` : `北市圖分館 · ${label}`
}

function renderMarkers(): void {
  if (!map || !markerLayer) return
  markerLayer.clearLayers()
  markersById.clear()

  for (const item of props.items) {
    const isSelected = item.spot.id === props.selectedSpotId
    const isOfficialLive = item.spot.hasLiveSeatFeed
    const isMockCommunity = item.spot.sourceType === 'mock-community'

    const fillColor = isOfficialLive ? '#1F5143' : isMockCommunity ? '#A66E24' : '#5F736B'

    const marker = L.circleMarker([item.spot.lat, item.spot.lng], {
      radius: isSelected ? 11 : 8,
      color: isSelected ? '#1F2421' : '#FFFDF9',
      weight: isSelected ? 3 : 2,
      fillColor,
      fillOpacity: 0.94,
    })

    // Security: bind safe DOM element created strictly via textContent (never raw HTML strings)
    const popupNode = createSafePopupNode(item.spot, buildSeatSummary(item))
    marker.bindPopup(popupNode, { closeButton: true, offset: [0, -6] })
    marker.on('click', () => {
      emit('select', item.spot.id)
    })

    marker.addTo(markerLayer)
    markersById.set(item.spot.id, marker)
  }
}

onMounted(() => {
  if (!mapContainer.value) return
  map = L.map(mapContainer.value, {
    center: [25.036, 121.542],
    zoom: 12,
    zoomControl: true,
  })

  const cartoApiKey = (import.meta.env.VITE_CARTO_API_KEY as string | undefined)?.trim()

  if (cartoApiKey) {
    L.tileLayer(
      `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(cartoApiKey)}`,
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20,
      },
    ).addTo(map)
  } else {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)
  }

  markerLayer = L.layerGroup().addTo(map)
  renderMarkers()
})

watch(
  () => [props.items, props.selectedSpotId] as const,
  ([nextItems, nextSelectedId], [prevItems, prevSelectedId]) => {
    // Redrawing closes an open popup, so skip it when only closing times changed (every minute)
    if (
      nextSelectedId === prevSelectedId &&
      nextItems.length === prevItems.length &&
      nextItems.every((item, i) => item.spot === prevItems[i].spot)
    ) {
      return
    }
    renderMarkers()
    if (map && nextSelectedId && nextSelectedId !== prevSelectedId) {
      const target = props.items.find((i) => i.spot.id === nextSelectedId)
      if (target) {
        map.panTo([target.spot.lat, target.spot.lng], { animate: true })
        markersById.get(nextSelectedId)?.openPopup()
      }
    }
  },
  { deep: false },
)

onBeforeUnmount(() => {
  map?.remove()
  map = null
  markerLayer = null
})

defineExpose({
  invalidateSize: () => map?.invalidateSize(),
})
</script>

<template>
  <div class="study-map relative h-full w-full overflow-hidden rounded-2xl border border-[#E5DCCB]">
    <div ref="mapContainer" class="h-full min-h-[420px] w-full" aria-label="台北閱讀空間互動地圖" />

    <!-- Map Legend -->
    <div
      class="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-xl border border-[#DFD5C3] bg-[#FFFDF9]/95 px-3 py-1.5 text-[11px] font-medium text-[#444038] shadow-sm backdrop-blur-xs"
    >
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-[#1F5143]" />
        北市圖即時空位
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-[#5F736B]" />
        北市圖其他分館
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-[#A66E24]" />
        模擬社群測試點
      </span>
    </div>
  </div>
</template>
