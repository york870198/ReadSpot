<script setup lang="ts">
import { Bike, Clock, RotateCcw, Search, SlidersHorizontal, TrainFront } from 'lucide-vue-next'
import type { TripFilter, TripFilterValidationResult } from '../domain/types'

const props = defineProps<{
  filter: TripFilter
  validation: TripFilterValidationResult
  districts: string[]
  resultCount: number
}>()

const emit = defineEmits<{
  updateFilter: [patch: Partial<TripFilter>]
  reset: []
}>()

function onKeywordInput(event: Event): void {
  emit('updateFilter', { keyword: (event.target as HTMLInputElement).value })
}

function onDistrictChange(event: Event): void {
  emit('updateFilter', { district: (event.target as HTMLSelectElement).value })
}

function onHoursInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value
  const parsed = raw === '' ? Number.NaN : Number(raw)
  emit('updateFilter', { intendedHours: parsed })
}
</script>

<template>
  <section
    aria-label="出發條件篩選"
    class="rounded-2xl border border-[#E5DCCB] bg-[#FFFDF9] p-4 shadow-xs"
  >
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <SlidersHorizontal class="h-4 w-4 text-[#1F5143]" />
        <h2 class="font-serif-study text-sm font-bold text-[#1F2421]">出發前條件設定</h2>
        <span
          class="tabular-nums rounded-full bg-[#EFE8DA] px-2 py-0.5 text-[11px] font-semibold text-[#5C584F]"
        >
          {{ resultCount }} 處符合
        </span>
      </div>
      <button
        type="button"
        class="inline-flex items-center gap-1 text-xs font-medium text-[#5C584F] transition hover:text-[#1F5143]"
        @click="emit('reset')"
      >
        <RotateCcw class="h-3.5 w-3.5" />
        重設條件
      </button>
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-12">
      <!-- Keyword -->
      <div class="sm:col-span-6">
        <label for="trip-keyword" class="mb-1 block text-xs font-medium text-[#5C584F]">
          地點、捷運站或關鍵字
        </label>
        <div class="relative">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8A8275]"
          />
          <input
            id="trip-keyword"
            type="text"
            :value="props.filter.keyword"
            placeholder="例如：總館、大安、插座、公館"
            class="w-full rounded-xl border bg-[#FAF7F1] py-2 pr-3 pl-9 text-sm text-[#1F2421] placeholder:text-[#9A9183] focus:bg-[#FFFDF9] focus:outline-none"
            :class="
              props.validation.errors.keyword
                ? 'border-[#A83F30] focus:border-[#A83F30]'
                : 'border-[#DFD5C3] focus:border-[#1F5143]'
            "
            @input="onKeywordInput"
          />
        </div>
        <p v-if="props.validation.errors.keyword" class="mt-1 text-xs text-[#A83F30]">
          {{ props.validation.errors.keyword }}
        </p>
      </div>

      <!-- District -->
      <div class="sm:col-span-3">
        <label for="trip-district" class="mb-1 block text-xs font-medium text-[#5C584F]">
          行政區
        </label>
        <select
          id="trip-district"
          :value="props.filter.district"
          class="w-full rounded-xl border border-[#DFD5C3] bg-[#FAF7F1] px-3 py-2 text-sm text-[#1F2421] focus:border-[#1F5143] focus:bg-[#FFFDF9] focus:outline-none"
          @change="onDistrictChange"
        >
          <option v-for="d in props.districts" :key="d" :value="d">{{ d }}</option>
        </select>
      </div>

      <!-- Intended Hours -->
      <div class="sm:col-span-3">
        <label for="trip-hours" class="mb-1 flex items-center gap-1 text-xs font-medium text-[#5C584F]">
          <Clock class="h-3.5 w-3.5 text-[#1F5143]" />
          預計停留（小時）
        </label>
        <input
          id="trip-hours"
          type="number"
          step="0.5"
          min="0.5"
          max="8"
          :value="Number.isFinite(props.filter.intendedHours) ? props.filter.intendedHours : ''"
          class="tabular-nums w-full rounded-xl border bg-[#FAF7F1] px-3 py-2 text-sm text-[#1F2421] focus:bg-[#FFFDF9] focus:outline-none"
          :class="
            props.validation.errors.intendedHours
              ? 'border-[#A83F30] focus:border-[#A83F30]'
              : 'border-[#DFD5C3] focus:border-[#1F5143]'
          "
          @input="onHoursInput"
        />
        <p v-if="props.validation.errors.intendedHours" class="mt-1 text-xs text-[#A83F30]">
          {{ props.validation.errors.intendedHours }}
        </p>
      </div>
    </div>

    <!-- Transit preference & Source toggles -->
    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE8DA] pt-3">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="mr-1 text-[11px] font-medium text-[#6C665B]">交通排序：</span>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition"
          :class="
            props.filter.transitPreference === 'youbike'
              ? 'bg-[#1F5143] text-[#FFFDF9]'
              : 'bg-[#F3EDE2] text-[#4C473E] hover:bg-[#E7DEC9]'
          "
          :aria-pressed="props.filter.transitPreference === 'youbike'"
          @click="emit('updateFilter', { transitPreference: 'youbike' })"
        >
          <Bike class="h-3.5 w-3.5" />
          YouBike 空柱優先
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition"
          :class="
            props.filter.transitPreference === 'mrt'
              ? 'bg-[#1F5143] text-[#FFFDF9]'
              : 'bg-[#F3EDE2] text-[#4C473E] hover:bg-[#E7DEC9]'
          "
          :aria-pressed="props.filter.transitPreference === 'mrt'"
          @click="emit('updateFilter', { transitPreference: 'mrt' })"
        >
          <TrainFront class="h-3.5 w-3.5" />
          捷運最近優先
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5">
        <button
          v-for="option in [
            { value: 'all', label: '全部空間' },
            { value: 'official-library', label: '北市圖官方' },
            { value: 'mock-community', label: '模擬社群測試點' },
          ] as const"
          :key="option.value"
          type="button"
          class="rounded-lg border px-2.5 py-1 text-xs font-medium transition"
          :class="
            props.filter.spotScope === option.value
              ? 'border-[#1F5143] bg-[#E8F1ED] text-[#1F5143]'
              : 'border-[#E5DCCB] bg-[#FFFDF9] text-[#5C584F] hover:bg-[#F3EDE2]'
          "
          :aria-pressed="props.filter.spotScope === option.value"
          @click="emit('updateFilter', { spotScope: option.value })"
        >
          {{ option.label }}
        </button>

        <label
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5DCCB] bg-[#FAF7F1] px-2.5 py-1 text-xs font-medium text-[#4C473E]"
        >
          <input
            type="checkbox"
            class="accent-[#1F5143]"
            :checked="props.filter.onlyLiveSeats"
            @change="
              emit('updateFilter', { onlyLiveSeats: ($event.target as HTMLInputElement).checked })
            "
          />
          僅看即時空位
        </label>
      </div>
    </div>
  </section>
</template>
