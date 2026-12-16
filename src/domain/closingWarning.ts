import type { ClosingWarning, WeeklySchedule } from './types'

function parseMinutesOfDay(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function getTaipeiTimeParts(now: Date): { dayOfWeek: number; minutesOfDay: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const parts = formatter.formatToParts(now)
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  }
  const weekdayToken = parts.find((p) => p.type === 'weekday')?.value ?? 'Wed'
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12')
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return {
    dayOfWeek: weekdayMap[weekdayToken] ?? 3,
    minutesOfDay: hour * 60 + minute,
  }
}

export function evaluateClosingWarning(
  schedule: WeeklySchedule,
  intendedHours: number,
  now: Date = new Date(),
): ClosingWarning {
  // sv-SE formats dates as YYYY-MM-DD
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' })
  if (schedule.closedDates?.includes(today)) {
    return {
      severity: 'closed',
      openTimeLabel: null,
      closeTimeLabel: null,
      message: '今日休館（國定假日或圖書整理清潔日），仍列出供預先規劃',
    }
  }

  const { dayOfWeek, minutesOfDay } = getTaipeiTimeParts(now)
  const isSunOrMon = dayOfWeek === 0 || dayOfWeek === 1
  const window = isSunOrMon ? schedule.sunMon : schedule.weekday

  const openMinutes = parseMinutesOfDay(window.open)
  const closeMinutes = parseMinutesOfDay(window.close)

  if (minutesOfDay < openMinutes || minutesOfDay >= closeMinutes) {
    return {
      severity: 'closed',
      openTimeLabel: window.open,
      closeTimeLabel: window.close,
      message: `目前非營業時段（今日開放 ${window.open}–${window.close}），仍列出供預先規劃`,
    }
  }

  const remainingMinutes = closeMinutes - minutesOfDay
  const intendedMinutes = Math.round(Math.max(0.5, intendedHours) * 60)

  if (remainingMinutes <= 45) {
    return {
      severity: 'closing-soon',
      openTimeLabel: window.open,
      closeTimeLabel: window.close,
      message: `提醒：距離今日閉館（${window.close}）僅剩約 ${remainingMinutes} 分鐘`,
    }
  }

  if (intendedMinutes > remainingMinutes) {
    const remainingHoursText = (remainingMinutes / 60).toFixed(1).replace(/\.0$/, '')
    return {
      severity: 'exceeds-stay',
      openTimeLabel: window.open,
      closeTimeLabel: window.close,
      message: `提醒：你預計停留 ${intendedHours} 小時，但今日 ${window.close} 閉館（尚餘約 ${remainingHoursText} 小時）`,
    }
  }

  return {
    severity: 'none',
    openTimeLabel: window.open,
    closeTimeLabel: window.close,
    message: `今日開放至 ${window.close}`,
  }
}
