<script setup lang="ts">
import {
  AlertCircle,
  Bike,
  BookOpen,
  Clock,
  Coffee,
  MapPin,
  TrainFront,
  Users,
} from 'lucide-vue-next'
import type { EnrichedReadingSpot } from '../stores/useReadSpotStore'
import { crowdLevelLabel, formatTaipeiTimestamp } from '../utils/formatTime'

defineProps<{
  items: EnrichedReadingSpot[]
  selectedSpotId: string | null
  isLoading: boolean
}>()

const emit = defineEmits<{
  select: [spotId: string]
  resetFilters: []
}>()
</script>

<template>
  <div class="space-y-3">
    <!-- Loading Skeleton -->
    <template v-if="isLoading && items.length === 0">
      <div
        v-for="n in 4"
        :key="n"
        class="animate-pulse rounded-2xl border border-[#E5DCCB] bg-[#FFFDF9] p-4"
      >
        <div class="h-5 w-2/3 rounded bg-[#EAE2D3]" />
        <div class="mt-2 h-3.5 w-1/2 rounded bg-[#F1EAE0]" />
        <div class="mt-4 flex gap-2">
          <div class="h-7 w-24 rounded-lg bg-[#EAE2D3]" />
          <div class="h-7 w-28 rounded-lg bg-[#F1EAE0]" />
        </div>
      </div>
    </template>

    <!-- Empty State + Recovery Action -->
    <div
      v-else-if="items.length === 0"
      class="rounded-2xl border border-dashed border-[#D6C9B3] bg-[#FFFDF9] p-8 text-center"
    >
      <BookOpen class="mx-auto h-8 w-8 text-[#8A8275]" />
      <h3 class="font-serif-study mt-3 text-base font-bold text-[#1F2421]">
        找不到符合條件的閱讀點
      </h3>
      <p class="mt-1 text-xs leading-relaxed text-[#5C584F]">
        目前篩選條件較嚴格，建議放寬行政區、關鍵字或取消「僅看即時空位」。
      </p>
      <button
        type="button"
        class="mt-4 rounded-xl bg-[#1F5143] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#173E33]"
        @click="emit('resetFilters')"
      >
        一鍵放寬並重設篩選條件
      </button>
    </div>

    <!-- Spot Cards -->
    <article
      v-for="item in items"
      :key="item.spot.id"
      role="button"
      tabindex="0"
      class="group cursor-pointer rounded-2xl border bg-[#FFFDF9] p-4 transition-all focus:ring-2 focus:ring-[#1F5143] focus:outline-none"
      :class="
        selectedSpotId === item.spot.id
          ? 'border-[#1F5143] ring-1 ring-[#1F5143]/30 shadow-md'
          : 'border-[#E5DCCB] hover:border-[#C7B79C] hover:shadow-sm'
      "
      @click="emit('select', item.spot.id)"
      @keydown.enter.prevent="emit('select', item.spot.id)"
      @keydown.space.prevent="emit('select', item.spot.id)"
    >
      <!-- Top Row: Source Tag + Live Seats / Crowd Badge -->
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="mb-1 flex flex-wrap items-center gap-1.5">
            <span
              v-if="item.spot.sourceType === 'official-library'"
              class="inline-flex items-center gap-1 rounded-md bg-[#E8F1ED] px-2 py-0.5 text-[11px] font-semibold text-[#1F5143]"
            >
              <BookOpen class="h-3 w-3" />
              北市圖官方
            </span>
            <span
              v-else
              class="inline-flex items-center gap-1 rounded-md bg-[#FBF0DC] px-2 py-0.5 text-[11px] font-semibold text-[#945D17]"
            >
              <Coffee class="h-3 w-3" />
              模擬社群測試點
            </span>

            <span class="text-[11px] text-[#7A7265]">{{ item.spot.district }}</span>
          </div>

          <h3
            class="font-serif-study truncate text-base font-bold text-[#1F2421] group-hover:text-[#1F5143]"
          >
            {{ item.spot.name }}
          </h3>
        </div>

        <!-- Seat Availability Pill -->
        <div class="shrink-0 text-right">
          <div
            v-if="item.spot.seatAvailability.kind === 'official-live'"
            class="rounded-xl px-2.5 py-1.5 text-center"
            :class="
              (item.spot.seatAvailability.freeCount ?? 0) > 15
                ? 'bg-[#E6F1EC] text-[#1F5143]'
                : (item.spot.seatAvailability.freeCount ?? 0) > 0
                  ? 'bg-[#FBF0DC] text-[#945D17]'
                  : 'bg-[#FBEAE7] text-[#A83F30]'
            "
          >
            <div class="tabular-nums text-base leading-none font-bold">
              {{ item.spot.seatAvailability.freeCount }}
              <span class="text-[11px] font-medium opacity-75">
                /{{ item.spot.seatAvailability.totalCount }}
              </span>
            </div>
            <div class="mt-0.5 text-[10px] font-medium">
              {{ item.spot.seatAvailability.dataMode === 'fallback' ? '快照空位' : '即時空位' }}
            </div>
          </div>

          <div
            v-else
            class="rounded-xl border border-[#E5DCCB] bg-[#FAF7F1] px-2.5 py-1.5 text-center"
          >
            <div class="inline-flex items-center gap-1 text-xs font-semibold text-[#4C473E]">
              <Users class="h-3 w-3 text-[#A66E24]" />
              {{ crowdLevelLabel(item.spot.seatAvailability.latestCrowdLevel) }}
            </div>
            <div class="mt-0.5 text-[10px] text-[#7A7265]">
              {{ item.spot.sourceType === 'mock-community' ? '模擬回報狀態' : '無官方空位' }}
            </div>
          </div>
        </div>
      </div>

      <!-- Closing Warning (shown without hiding spot) -->
      <div
        v-if="item.closingWarning.severity !== 'none'"
        class="mt-2.5 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium"
        :class="
          item.closingWarning.severity === 'closed'
            ? 'bg-[#FBEAE7] text-[#9A3528]'
            : 'bg-[#FDF4E3] text-[#8F5914]'
        "
      >
        <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{{ item.closingWarning.message }}</span>
      </div>

      <!-- Transit Summary Strip -->
      <div
        class="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#EFE8DA] bg-[#FAF7F1] px-3 py-2 text-xs"
      >
        <div class="flex items-center gap-2">
          <Bike class="h-4 w-4 shrink-0 text-[#A66E24]" />
          <div class="min-w-0">
            <div class="text-[10px] text-[#7A7265]">5 分鐘內可還空柱</div>
            <div class="tabular-nums truncate font-semibold text-[#1F2421]">
              <template v-if="item.nearbyBikeStations.length > 0">
                {{ item.nearbyBikeStations.length }} 站 · 共 {{ item.totalNearbyReturnDocks }} 空柱
              </template>
              <template v-else>周邊暫無站點資料</template>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <TrainFront class="h-4 w-4 shrink-0 text-[#1F5143]" />
          <div class="min-w-0">
            <div class="text-[10px] text-[#7A7265]">最近捷運站</div>
            <div class="tabular-nums truncate font-semibold text-[#1F2421]">
              <template v-if="item.nearestMrtStation">
                {{ item.nearestMrtStation.name }} · 步行 {{ item.nearestMrtStation.walkingMinutes }} 分
              </template>
              <template v-else>—</template>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer: Address & Data Freshness -->
      <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7A7265]">
        <span class="inline-flex min-w-0 items-center gap-1 truncate">
          <MapPin class="h-3 w-3 shrink-0" />
          <span class="truncate">{{ item.spot.address }}</span>
        </span>
        <span class="tabular-nums inline-flex shrink-0 items-center gap-1">
          <Clock class="h-3 w-3" />
          更新：{{ formatTaipeiTimestamp(item.spot.seatAvailability.updatedAt) }}
        </span>
      </div>
    </article>
  </div>
</template>
