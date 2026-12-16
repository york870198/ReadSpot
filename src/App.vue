<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { BookMarked, List, Map as MapIcon } from 'lucide-vue-next'
import { useReadSpotStore } from './stores/useReadSpotStore'
import DataStatusBanner from './components/DataStatusBanner.vue'
import TripFilterBar from './components/TripFilterBar.vue'
import SpotCardList from './components/SpotCardList.vue'
import SpotMap from './components/SpotMap.vue'
import SpotDetailDrawer from './components/SpotDetailDrawer.vue'

const store = useReadSpotStore()
const mobileView = ref<'list' | 'map'>('list')
const mobileDrawer = ref<HTMLDialogElement | null>(null)
const mapComponentRef = ref<InstanceType<typeof SpotMap> | null>(null)

let clockTimer: number | undefined

onMounted(() => {
  store.loadData()
  clockTimer = window.setInterval(store.updateNow, 60_000)
})

onBeforeUnmount(() => window.clearInterval(clockTimer))

function handleSelectSpot(spotId: string): void {
  store.selectSpot(spotId)
  // From Tailwind's lg breakpoint up the docked panel shows the details instead
  if (!window.matchMedia('(min-width: 64rem)').matches) mobileDrawer.value?.showModal()
}

async function switchMobileView(view: 'list' | 'map'): Promise<void> {
  mobileView.value = view
  if (view === 'map') {
    await nextTick()
    mapComponentRef.value?.invalidateSize()
  }
}
</script>

<template>
  <div class="min-h-screen bg-[#F6F1E7] text-[#1F2421]">
    <!-- Study Room Top Bar -->
    <header class="sticky top-0 z-30 border-b border-[#E2D8C5] bg-[#FAF6EE]/95 backdrop-blur-sm">
      <div class="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F5143] text-[#F6F1E7] shadow-xs"
          >
            <BookMarked class="h-5 w-5" />
          </div>
          <div>
            <h1 class="font-serif-study text-lg leading-tight font-bold tracking-wide text-[#1F2421]">
              讀點 ReadSpot
            </h1>
            <p class="text-[11px] text-[#6C665B]">台北閱讀空間 × 即時座位與 YouBike 空柱雷達</p>
          </div>
        </div>

        <!-- Mobile List / Map Switcher -->
        <div
          class="inline-flex rounded-xl border border-[#DFD5C3] bg-[#EFE8DA] p-0.5 lg:hidden"
          role="tablist"
          aria-label="切換檢視模式"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="mobileView === 'list'"
            class="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
            :class="
              mobileView === 'list'
                ? 'bg-[#FFFDF9] text-[#1F5143] shadow-xs'
                : 'text-[#5C584F]'
            "
            @click="switchMobileView('list')"
          >
            <List class="h-3.5 w-3.5" />
            清單
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mobileView === 'map'"
            class="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition"
            :class="
              mobileView === 'map'
                ? 'bg-[#FFFDF9] text-[#1F5143] shadow-xs'
                : 'text-[#5C584F]'
            "
            @click="switchMobileView('map')"
          >
            <MapIcon class="h-3.5 w-3.5" />
            地圖
          </button>
        </div>
      </div>
    </header>

    <!-- Main Container -->
    <main class="mx-auto max-w-7xl space-y-4 px-4 py-4 pb-10">
      <DataStatusBanner
        :data-mode="store.dataMode"
        :source-label="store.sourceLabel"
        :warning-message="store.warningMessage"
        :last-fetched-at="store.lastFetchedAt"
        :is-loading="store.isLoading"
        :simulate-api-failure="store.simulateApiFailure"
        @refresh="store.loadData({ forceRefresh: true })"
        @retry="store.retryLiveConnection()"
        @toggle-simulate-failure="store.toggleSimulateFailure($event)"
      />

      <TripFilterBar
        :filter="store.tripFilter"
        :validation="store.filterValidation"
        :districts="store.districts"
        :result-count="store.filteredSpots.length"
        @update-filter="store.applyFilter($event)"
        @reset="store.resetFilters()"
      />

      <!-- Responsive Workspace: Mobile Tabs / Desktop 3-Column Study Desk -->
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <!-- Left Column: Spot List -->
        <section
          aria-label="閱讀點清單"
          class="lg:col-span-4 lg:max-h-[calc(100vh-220px)] lg:overflow-y-auto lg:pr-1"
          :class="mobileView === 'list' ? 'block' : 'hidden lg:block'"
        >
          <SpotCardList
            :items="store.filteredSpots"
            :selected-spot-id="store.selectedSpotId"
            :is-loading="store.isLoading"
            @select="handleSelectSpot"
            @reset-filters="store.resetFilters()"
          />
        </section>

        <!-- Center Column: Interactive Map -->
        <section
          aria-label="互動地圖"
          class="h-[62vh] min-h-[420px] lg:col-span-4 lg:h-[calc(100vh-220px)]"
          :class="mobileView === 'map' ? 'block' : 'hidden lg:block'"
        >
          <SpotMap
            ref="mapComponentRef"
            :items="store.filteredSpots"
            :selected-spot-id="store.selectedSpotId"
            @select="handleSelectSpot"
          />
        </section>

        <!-- Right Column (Desktop): Docked Detail Drawer -->
        <section
          aria-label="點位詳情與現場回報"
          class="hidden lg:col-span-4 lg:block lg:h-[calc(100vh-220px)]"
        >
          <SpotDetailDrawer
            v-if="store.selectedEnrichedSpot"
            :item="store.selectedEnrichedSpot"
            :on-submit-report="store.submitCrowdReport"
          />
          <div
            v-else
            class="flex h-full items-center justify-center rounded-2xl border border-dashed border-[#D6C9B3] bg-[#FFFDF9] p-6 text-center text-sm text-[#6C665B]"
          >
            請從左側清單或地圖點選任一閱讀點，檢視即時座位、周邊 YouBike 空柱與捷運距離。
          </div>
        </section>
      </div>
    </main>

    <!-- Mobile Bottom Sheet: native dialog gives Esc, focus trap and focus return -->
    <dialog
      ref="mobileDrawer"
      aria-label="點位詳情與現場回報"
      class="mt-auto h-[84vh] max-h-none w-full max-w-none overflow-hidden bg-transparent backdrop:bg-[#1F2421]/45 backdrop:backdrop-blur-[1px]"
      @click.self="mobileDrawer?.close()"
    >
      <SpotDetailDrawer
        v-if="store.selectedEnrichedSpot"
        :item="store.selectedEnrichedSpot"
        :on-submit-report="store.submitCrowdReport"
        :show-close-button="true"
        @close="mobileDrawer?.close()"
      />
    </dialog>

    <!-- Transparent Attribution Footer -->
    <footer class="border-t border-[#E2D8C5] bg-[#FAF6EE] px-4 py-4 text-center text-[11px] text-[#6C665B]">
      <p>
        官方資料來源：臺北市政府資料大平臺（政府資料開放授權條款 OGDL）— 臺北市立圖書館座位狀況、YouBike 2.0 即時站點；地圖圖磚：OpenStreetMap / CARTO。
      </p>
      <p class="mt-1">
        模擬社群點位與現場回報均為 MVP 功能演示測試資料，不含第三方未明文授權之商用咖啡廳資料集。
      </p>
    </footer>
  </div>
</template>
