import type {
  CrowdLevel,
  CrowdReportInput,
  CrowdReportValidationResult,
  ReadingSpot,
  TripFilter,
  TripFilterValidationResult,
} from './types'

const VALID_CROWD_LEVELS: readonly CrowdLevel[] = ['quiet', 'moderate', 'crowded']
export const MAX_REPORT_NOTE_LENGTH = 120
export const MAX_KEYWORD_LENGTH = 40
export const REPORT_COOLDOWN_MS = 5000

/**
 * Strips ASCII control characters and normalizes whitespace.
 * Note: Rendering safety (XSS defense) is enforced at the sink via Vue text
 * interpolation and DOM textContent (never v-html or innerHTML).
 */
export function sanitizePlainTextInput(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function validateTripFilter(filter: TripFilter): TripFilterValidationResult {
  const errors: TripFilterValidationResult['errors'] = {}

  if (!Number.isFinite(filter.intendedHours) || filter.intendedHours < 0.5 || filter.intendedHours > 8) {
    errors.intendedHours = '預計停留時間須介於 0.5 至 8 小時之間'
  }

  const cleanedKeyword = sanitizePlainTextInput(filter.keyword)
  if (cleanedKeyword.length > MAX_KEYWORD_LENGTH) {
    errors.keyword = `搜尋關鍵字請勿超過 ${MAX_KEYWORD_LENGTH} 字`
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

/**
 * Validates a Crowd Report before demo submission.
 * Security boundary note: Client-side validation and cooldown protect UX only;
 * a production deployment MUST enforce server-side validation, rate limiting,
 * and abuse prevention.
 */
export function validateCrowdReport(
  input: CrowdReportInput,
  options?: { lastSubmittedAtMs?: number | null; nowMs?: number },
): CrowdReportValidationResult {
  const errors: CrowdReportValidationResult['errors'] = {}
  const sanitizedNote = sanitizePlainTextInput(input.note)

  if (!input.crowdLevel || !VALID_CROWD_LEVELS.includes(input.crowdLevel as CrowdLevel)) {
    errors.crowdLevel = '請先選擇目前的現場擁擠程度'
  }

  if (sanitizedNote.length > MAX_REPORT_NOTE_LENGTH) {
    errors.note = `備註字數請控制在 ${MAX_REPORT_NOTE_LENGTH} 字以內（目前 ${sanitizedNote.length} 字）`
  }

  if (options?.lastSubmittedAtMs != null) {
    const nowMs = options.nowMs ?? Date.now()
    const elapsed = nowMs - options.lastSubmittedAtMs
    if (elapsed >= 0 && elapsed < REPORT_COOLDOWN_MS) {
      const waitSec = Math.ceil((REPORT_COOLDOWN_MS - elapsed) / 1000)
      errors.cooldown = `為避免重複送出，請稍候 ${waitSec} 秒再試（前端節流示範）`
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    sanitizedNote,
    errors,
  }
}

/**
 * Builds a Leaflet popup DOM element using pure textContent (zero innerHTML / string concatenation)
 * so malicious strings from external APIs or user Crowd Reports cannot execute scripts.
 */
export function createSafePopupNode(spot: ReadingSpot, seatSummary: string): HTMLElement {
  const container = document.createElement('div')
  container.className = 'readspot-popup'

  const title = document.createElement('div')
  title.className = 'readspot-popup-title'
  title.textContent = spot.name

  const meta = document.createElement('div')
  meta.className = 'readspot-popup-meta'
  meta.textContent = `${spot.district} · ${seatSummary}`

  const latestReport = spot.crowdReports[0]
  container.appendChild(title)
  container.appendChild(meta)

  if (latestReport?.note) {
    const noteEl = document.createElement('div')
    noteEl.className = 'readspot-popup-note'
    noteEl.textContent = `最新現場回報：${latestReport.note}`
    container.appendChild(noteEl)
  }

  return container
}
