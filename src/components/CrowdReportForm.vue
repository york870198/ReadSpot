<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { CheckCircle2, Info, MessageSquarePlus, ShieldCheck } from 'lucide-vue-next'
import { MAX_REPORT_NOTE_LENGTH } from '../domain/reportValidation'
import type { CrowdLevel, CrowdReportInput, CrowdReportValidationResult } from '../domain/types'

const props = defineProps<{
  spotId: string
  spotName: string
  onSubmitReport: (spotId: string, input: CrowdReportInput) => CrowdReportValidationResult
}>()

// The form is mounted twice (docked panel and mobile dialog), so the id must be per instance
const noteId = useId()
const crowdLevel = ref<CrowdLevel | ''>('')
const note = ref('')
const errors = ref<CrowdReportValidationResult['errors']>({})
const successMessage = ref<string | null>(null)

watch(
  () => props.spotId,
  () => {
    crowdLevel.value = ''
    note.value = ''
    errors.value = {}
    successMessage.value = null
  },
)

function handleSubmit(): void {
  successMessage.value = null
  const result = props.onSubmitReport(props.spotId, {
    crowdLevel: crowdLevel.value,
    note: note.value,
  })

  if (!result.valid) {
    errors.value = result.errors
    return
  }

  errors.value = {}
  crowdLevel.value = ''
  note.value = ''
  successMessage.value = '已更新至目前畫面（功能演示：未寫入後端資料庫）'
}
</script>

<template>
  <form
    class="rounded-2xl border border-[#DFD5C3] bg-[#FAF7F1] p-4"
    novalidate
    @submit.prevent="handleSubmit"
  >
    <div class="flex items-center gap-2">
      <MessageSquarePlus class="h-4 w-4 text-[#1F5143]" />
      <h4 class="font-serif-study text-sm font-bold text-[#1F2421]">提交現場回報（Crowd Report）</h4>
    </div>

    <!-- Explicit MVP Demo Disclaimer -->
    <div
      class="mt-2 flex items-start gap-2 rounded-xl border border-[#DFC9A4] bg-[#FDF6E9] px-3 py-2 text-[11px] leading-relaxed text-[#7D4D10]"
    >
      <Info class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A66E24]" />
      <p>
        <strong>MVP 功能演示：</strong>
        所有閱讀點皆可體驗現場回報（補充插座、安靜度或擁擠感）。因本版本無實際後端資料庫，送出後僅於當前瀏覽器介面即時呈現，<strong>不會實際儲存資料</strong>。
      </p>
    </div>

    <!-- Crowd Level Radio Cards -->
    <fieldset class="mt-3">
      <legend class="mb-1.5 text-xs font-medium text-[#4C473E]">
        目前現場擁擠程度 <span class="text-[#A83F30]">*</span>
      </legend>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="opt in [
            { value: 'quiet', label: '寬敞安靜', hint: '多空位' },
            { value: 'moderate', label: '適中微忙', hint: '約半滿' },
            { value: 'crowded', label: '接近客滿', hint: '一位難求' },
          ] as const"
          :key="opt.value"
          type="button"
          class="rounded-xl border px-2 py-2 text-center transition"
          :class="
            crowdLevel === opt.value
              ? 'border-[#1F5143] bg-[#1F5143] text-[#FFFDF9] shadow-xs'
              : 'border-[#DFD5C3] bg-[#FFFDF9] text-[#1F2421] hover:border-[#1F5143]/50'
          "
          :aria-pressed="crowdLevel === opt.value"
          @click="crowdLevel = opt.value"
        >
          <div class="text-xs font-semibold">{{ opt.label }}</div>
          <div
            class="mt-0.5 text-[10px]"
            :class="crowdLevel === opt.value ? 'text-[#DCEBE4]' : 'text-[#7A7265]'"
          >
            {{ opt.hint }}
          </div>
        </button>
      </div>
      <p v-if="errors.crowdLevel" class="mt-1.5 text-xs font-medium text-[#A83F30]">
        {{ errors.crowdLevel }}
      </p>
    </fieldset>

    <!-- Optional Note -->
    <div class="mt-3">
      <div class="mb-1 flex items-center justify-between">
        <label :for="noteId" class="text-xs font-medium text-[#4C473E]">
          現場補充備註（選填）
        </label>
        <span
          class="tabular-nums text-[11px]"
          :class="note.length > MAX_REPORT_NOTE_LENGTH ? 'font-semibold text-[#A83F30]' : 'text-[#7A7265]'"
        >
          {{ note.length }} / {{ MAX_REPORT_NOTE_LENGTH }}
        </span>
      </div>
      <textarea
        :id="noteId"
        v-model="note"
        rows="2"
        placeholder="例如：9F 靠窗插座區已滿，一般自修桌還有很多空位"
        class="w-full resize-none rounded-xl border bg-[#FFFDF9] px-3 py-2 text-xs text-[#1F2421] placeholder:text-[#9A9183] focus:outline-none"
        :class="
          errors.note
            ? 'border-[#A83F30] focus:border-[#A83F30]'
            : 'border-[#DFD5C3] focus:border-[#1F5143]'
        "
      />
      <p v-if="errors.note" class="mt-1 text-xs font-medium text-[#A83F30]">{{ errors.note }}</p>
    </div>

    <!-- Cooldown / Success feedback -->
    <p v-if="errors.cooldown" class="mt-2 text-xs font-medium text-[#945D17]">
      {{ errors.cooldown }}
    </p>
    <p
      v-if="successMessage"
      class="mt-2 flex items-center gap-1.5 rounded-lg bg-[#E6F1EC] px-2.5 py-1.5 text-xs font-medium text-[#1F5143]"
    >
      <CheckCircle2 class="h-3.5 w-3.5 shrink-0" />
      {{ successMessage }}
    </p>

    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <span class="inline-flex items-center gap-1 text-[10px] text-[#6C665B]">
        <ShieldCheck class="h-3.5 w-3.5 text-[#1F5143]" />
        純文字安全輸出（XSS 防護）
      </span>
      <button
        type="submit"
        class="rounded-xl bg-[#1F5143] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#173E33]"
      >
        送出回報（演示）
      </button>
    </div>
  </form>
</template>
