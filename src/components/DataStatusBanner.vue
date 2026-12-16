<script setup lang="ts">
import { AlertTriangle, CheckCircle2, RefreshCw, WifiOff } from 'lucide-vue-next'
import { formatTaipeiTimestamp } from '../utils/formatTime'
import type { DataMode } from '../domain/types'

defineProps<{
  dataMode: Exclude<DataMode, 'mock'>
  sourceLabel: string
  warningMessage: string | null
  lastFetchedAt: string | null
  isLoading: boolean
  simulateApiFailure: boolean
}>()

const emit = defineEmits<{
  refresh: []
  retry: []
  toggleSimulateFailure: [enabled: boolean]
}>()
</script>

<template>
  <div class="space-y-2">
    <div
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DCCB] bg-[#FFFDF9] px-3.5 py-2.5 text-xs shadow-xs"
    >
      <div class="flex flex-wrap items-center gap-2 text-[#444038]">
        <span
          v-if="dataMode === 'live'"
          class="inline-flex items-center gap-1.5 rounded-full bg-[#E6F1EC] px-2.5 py-0.5 font-semibold text-[#1F5143]"
        >
          <CheckCircle2 class="h-3.5 w-3.5" />
          即時連線中
        </span>
        <span
          v-else
          class="inline-flex items-center gap-1.5 rounded-full bg-[#FBF0DC] px-2.5 py-0.5 font-semibold text-[#945D17]"
        >
          <WifiOff class="h-3.5 w-3.5" />
          Fallback 快照模式
        </span>

        <span class="text-[#5C584F]">{{ sourceLabel }}</span>
        <span class="hidden text-[#C9BDA8] sm:inline">｜</span>
        <span class="tabular-nums font-medium text-[#1F2421]">
          最後更新：{{ formatTaipeiTimestamp(lastFetchedAt) }}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <label
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5DCCB] bg-[#F6F1E7] px-2.5 py-1 text-[11px] font-medium text-[#5C584F] transition hover:border-[#B57A2B] hover:text-[#1F2421]"
          title="提供面試驗收一鍵重現 API 異常降級與回復流程"
        >
          <input
            type="checkbox"
            class="accent-[#A66E24]"
            :checked="simulateApiFailure"
            @change="emit('toggleSimulateFailure', ($event.target as HTMLInputElement).checked)"
          />
          模擬 API 異常
        </label>

        <button
          type="button"
          class="inline-flex items-center gap-1 rounded-lg border border-[#D8CCB7] bg-[#FFFDF9] px-2.5 py-1 text-[11px] font-medium text-[#1F5143] transition hover:bg-[#EFE8DA] disabled:opacity-50"
          :disabled="isLoading"
          @click="emit('refresh')"
        >
          <RefreshCw class="h-3 w-3" :class="{ 'animate-spin': isLoading }" />
          重新整理
        </button>
      </div>
    </div>

    <div
      v-if="warningMessage"
      role="alert"
      class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFC08D] bg-[#FDF6E9] px-3.5 py-2.5 text-xs text-[#7D4D10]"
    >
      <div class="flex items-start gap-2">
        <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-[#A66E24]" />
        <p class="leading-relaxed">{{ warningMessage }}</p>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-lg bg-[#A66E24] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#8C5B1C]"
        @click="emit('retry')"
      >
        重新連線回復即時資料
      </button>
    </div>
  </div>
</template>
