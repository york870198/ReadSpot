<script setup lang="ts">
import {
  AlertTriangle,
  Bike,
  BookOpen,
  Clock,
  Coffee,
  MapPin,
  TrainFront,
  X,
} from 'lucide-vue-next'
import type { EnrichedReadingSpot } from '../stores/useReadSpotStore'
import type { CrowdReportInput, CrowdReportValidationResult } from '../domain/types'
import { crowdLevelLabel, formatTaipeiTimestamp, mrtLineBadgeStyle } from '../utils/formatTime'
import CrowdReportForm from './CrowdReportForm.vue'

defineProps<{
  item: EnrichedReadingSpot
  onSubmitReport: (spotId: string, input: CrowdReportInput) => CrowdReportValidationResult
  showCloseButton?: boolean
}>()

const emit = defineEmits<{
  close: []
}>()
</script>

<template>
  <aside
    aria-label="閱讀點詳細資訊"
    class="flex h-full flex-col overflow-hidden rounded-t-3xl border border-[#DFD5C3] bg-[#FFFDF9] shadow-xl lg:rounded-2xl lg:shadow-sm"
  >
    <!-- Header -->
    <div class="flex items-start justify-between gap-3 border-b border-[#EFE8DA] bg-[#FAF7F1] px-5 py-4">
      <div class="min-w-0">
        <div class="mb-1.5 flex flex-wrap items-center gap-1.5">
          <span
            v-if="item.spot.sourceType === 'official-library'"
            class="inline-flex items-center gap-1 rounded-md bg-[#E8F1ED] px-2 py-0.5 text-[11px] font-semibold text-[#1F5143]"
          >
            <BookOpen class="h-3 w-3" />
            臺北市立圖書館（OGDL 官方資料）
          </span>
          <span
            v-else
            class="inline-flex items-center gap-1 rounded-md bg-[#FBF0DC] px-2 py-0.5 text-[11px] font-semibold text-[#945D17]"
          >
            <Coffee class="h-3 w-3" />
            模擬社群測試點
          </span>
          <span class="text-xs text-[#6C665B]">{{ item.spot.district }}</span>
        </div>

        <h3 class="font-serif-study text-lg font-bold text-[#1F2421]">
          {{ item.spot.name }}
        </h3>
        <p class="mt-1 flex items-center gap-1 text-xs text-[#5C584F]">
          <MapPin class="h-3.5 w-3.5 shrink-0 text-[#8A8275]" />
          <span>{{ item.spot.address }}</span>
        </p>
      </div>

      <button
        v-if="showCloseButton"
        type="button"
        aria-label="關閉詳情面板"
        class="rounded-xl border border-[#DFD5C3] bg-[#FFFDF9] p-1.5 text-[#5C584F] transition hover:bg-[#EFE8DA] hover:text-[#1F2421]"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <!-- Scrollable Content -->
    <div class="flex-1 space-y-5 overflow-y-auto px-5 py-4">
      <!-- Explicit Mock Community Notice -->
      <div
        v-if="item.spot.sourceType === 'mock-community'"
        class="rounded-xl border border-[#DFC08D] bg-[#FDF6E9] px-3.5 py-2.5 text-xs leading-relaxed text-[#7D4D10]"
      >
        <strong>資料性質聲明：</strong>
        本點位為<strong>「模擬使用者分享的資訊登錄」測試資料，非真實商家即時結果</strong>；正式商業化前將透過資料層 Adapter 切換至明確可商用之合法資料源（詳見 ADR-0001）。
      </div>

      <!-- Closing Warning -->
      <div
        class="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
        :class="
          item.closingWarning.severity === 'closed'
            ? 'border-[#E7B7AF] bg-[#FBEAE7] text-[#9A3528]'
            : item.closingWarning.severity !== 'none'
              ? 'border-[#DFC08D] bg-[#FDF4E3] text-[#8F5914]'
              : 'border-[#DCE6E1] bg-[#F3F8F5] text-[#1F5143]'
        "
      >
        <AlertTriangle
          v-if="item.closingWarning.severity !== 'none'"
          class="mt-0.5 h-4 w-4 shrink-0"
        />
        <Clock v-else class="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <div>{{ item.closingWarning.message }}</div>
          <div class="mt-0.5 text-[11px] opacity-80">
            <template v-if="item.closingWarning.openTimeLabel">
              今日開放時段：{{ item.closingWarning.openTimeLabel }}–{{ item.closingWarning.closeTimeLabel }}
            </template>
            <template v-if="item.spot.priceHint"> · {{ item.spot.priceHint }}</template>
          </div>
        </div>
      </div>

      <!-- Feature Tags -->
      <div class="flex flex-wrap gap-1.5">
        <span
          v-for="feat in item.spot.features"
          :key="feat"
          class="rounded-lg border border-[#E5DCCB] bg-[#FAF7F1] px-2.5 py-1 text-[11px] font-medium text-[#4C473E]"
        >
          {{ feat }}
        </span>
      </div>

      <!-- Section 1: Seat Availability -->
      <section class="space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h4 class="font-serif-study text-sm font-bold text-[#1F2421]">座位狀態（Seat Availability）</h4>
          <span class="tabular-nums text-[11px] text-[#6C665B]">
            最後更新：{{ formatTaipeiTimestamp(item.spot.seatAvailability.updatedAt) }}
          </span>
        </div>

        <div
          v-if="item.spot.seatAvailability.kind === 'official-live'"
          class="rounded-2xl border border-[#D8E5DF] bg-[#F4F9F6] p-3.5"
        >
          <div class="flex items-baseline justify-between">
            <span class="text-xs font-medium text-[#3B594F]">
              {{ item.spot.seatAvailability.dataMode === 'fallback' ? '快照' : '即時' }}自習座位合計
              <span class="block text-[10px] font-normal">不含討論室、視聽與電腦區</span>
            </span>
            <div class="tabular-nums shrink-0 text-2xl font-bold text-[#1F5143]">
              {{ item.spot.seatAvailability.freeCount }}
              <span class="text-sm font-medium text-[#5C756C]">
                / {{ item.spot.seatAvailability.totalCount }} 席
              </span>
            </div>
          </div>

          <div class="mt-3 divide-y divide-[#E1ECE7] rounded-xl border border-[#DCE8E2] bg-[#FFFDF9]">
            <div
              v-for="area in item.spot.seatAvailability.areas"
              :key="area.areaId"
              class="flex items-center justify-between px-3 py-2 text-xs"
            >
              <div class="min-w-0">
                <span class="mr-1.5 rounded bg-[#EFE8DA] px-1.5 py-0.5 text-[10px] font-semibold text-[#4C473E]">
                  {{ area.floorName }}
                </span>
                <span class="font-medium text-[#1F2421]">{{ area.areaName }}</span>
              </div>
              <span
                class="tabular-nums shrink-0 font-bold"
                :class="area.freeCount > 0 ? 'text-[#1F5143]' : 'text-[#A83F30]'"
              >
                {{ area.freeCount }} / {{ area.totalCount }}
              </span>
            </div>
          </div>
        </div>

        <div
          v-else
          class="rounded-2xl border border-[#E5DCCB] bg-[#FAF7F1] p-3.5 text-xs text-[#4C473E]"
        >
          <p>
            此閱讀點目前無官方即時座位感測系統，最新現場回報狀態為：
            <strong class="text-[#1F2421]">
              {{ crowdLevelLabel(item.spot.seatAvailability.latestCrowdLevel) }}
            </strong>
            。
          </p>
        </div>
      </section>

      <!-- Section 2: Transit Overlay (YouBike Return Docks + Nearest MRT) -->
      <section class="space-y-3">
        <h4 class="font-serif-study text-sm font-bold text-[#1F2421]">抵達交通與 YouBike 還車雷達</h4>

        <!-- Nearest MRT -->
        <div
          v-if="item.nearestMrtStation"
          class="flex items-center justify-between gap-3 rounded-xl border border-[#E5DCCB] bg-[#FAF7F1] px-3.5 py-2.5"
        >
          <div class="flex items-center gap-2.5">
            <TrainFront class="h-4 w-4 shrink-0 text-[#1F5143]" />
            <div>
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-sm font-bold text-[#1F2421]">
                  捷運{{ item.nearestMrtStation.name }}站
                </span>
                <span
                  v-for="line in item.nearestMrtStation.lines"
                  :key="line"
                  class="rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                  :style="{ backgroundColor: mrtLineBadgeStyle(line).bg }"
                >
                  {{ mrtLineBadgeStyle(line).label }}
                </span>
              </div>
              <div class="tabular-nums mt-0.5 text-[11px] text-[#6C665B]">
                距離約 {{ item.nearestMrtStation.distanceMeters }} 公尺
              </div>
            </div>
          </div>
          <div class="tabular-nums shrink-0 rounded-lg bg-[#E8F1ED] px-2.5 py-1 text-xs font-bold text-[#1F5143]">
            步行約 {{ item.nearestMrtStation.walkingMinutes }} 分
          </div>
        </div>

        <!-- Nearby YouBike 2.0 Stations (Individual listing per user decision) -->
        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="inline-flex items-center gap-1.5 font-semibold text-[#1F2421]">
              <Bike class="h-4 w-4 text-[#A66E24]" />
              周邊 YouBike 2.0 站點（可還車空柱）
            </span>
            <span class="text-[11px] text-[#6C665B]">
              {{
                item.nearbyBikeStations.length > 5
                  ? `列出最近 5 站，共 ${item.nearbyBikeStations.length} 站`
                  : '逐站列出供自行判斷'
              }}
            </span>
          </div>

          <div
            v-if="item.nearbyBikeStations.length === 0"
            class="rounded-xl border border-dashed border-[#DFD5C3] p-3 text-center text-xs text-[#6C665B]"
          >
            周邊 700 公尺內暫無 YouBike 2.0 站點資料
          </div>

          <ul v-else class="space-y-2">
            <li
              v-for="st in item.nearbyBikeStations.slice(0, 5)"
              :key="st.sno"
              class="flex items-center justify-between gap-3 rounded-xl border border-[#E5DCCB] bg-[#FFFDF9] px-3.5 py-2.5"
            >
              <div class="min-w-0">
                <div class="truncate text-xs font-bold text-[#1F2421]">{{ st.name }}</div>
                <div class="tabular-nums mt-0.5 text-[11px] text-[#6C665B]">
                  步行約 {{ st.walkingMinutes }} 分（{{ st.distanceMeters }}m）· 可借 {{ st.rentBikes }} 車
                </div>
                <div class="tabular-nums mt-0.5 text-[10px] text-[#8A8275]">
                  站點更新：{{ formatTaipeiTimestamp(st.updatedAt) }}
                </div>
              </div>

              <div
                class="shrink-0 rounded-xl px-2.5 py-1.5 text-center"
                :class="
                  st.returnDocks >= 5
                    ? 'bg-[#E6F1EC] text-[#1F5143]'
                    : st.returnDocks > 0
                      ? 'bg-[#FBF0DC] text-[#945D17]'
                      : 'bg-[#FBEAE7] text-[#A83F30]'
                "
              >
                <div class="tabular-nums text-base leading-none font-bold">{{ st.returnDocks }}</div>
                <div class="mt-0.5 text-[10px] font-medium">可還空柱</div>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <!-- Section 3: Crowd Reports History + Demo Form -->
      <section class="space-y-3 border-t border-[#EFE8DA] pt-4">
        <div class="flex items-center justify-between">
          <h4 class="font-serif-study text-sm font-bold text-[#1F2421]">
            最新現場回報（{{ item.spot.crowdReports.length }}）
          </h4>
        </div>

        <ul v-if="item.spot.crowdReports.length > 0" class="space-y-2">
          <li
            v-for="rep in item.spot.crowdReports"
            :key="rep.id"
            class="rounded-xl border border-[#E5DCCB] bg-[#FFFDF9] px-3.5 py-2.5 text-xs"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="rounded-md bg-[#EFE8DA] px-2 py-0.5 text-[11px] font-semibold text-[#1F2421]">
                {{ crowdLevelLabel(rep.crowdLevel) }}
              </span>
              <span class="tabular-nums text-[10px] text-[#7A7265]">
                {{ formatTaipeiTimestamp(rep.reportedAt) }} · 演示紀錄
              </span>
            </div>
            <!-- Security: pure Vue text interpolation, never v-html -->
            <p v-if="rep.note" class="mt-1.5 leading-relaxed break-words text-[#444038]">
              {{ rep.note }}
            </p>
          </li>
        </ul>

        <p v-else class="text-xs text-[#7A7265]">
          目前尚無現場回報，歡迎補充插座、安靜度或冷氣體感。
        </p>

        <CrowdReportForm
          :spot-id="item.spot.id"
          :spot-name="item.spot.name"
          :on-submit-report="onSubmitReport"
        />
      </section>
    </div>
  </aside>
</template>
