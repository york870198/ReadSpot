export function formatTaipeiTimestamp(isoOrDateString: string | null): string {
  if (!isoOrDateString) return '尚無即時時間'

  // Handle YouBike format like "2026-12-16 14:57:04" cleanly
  const normalized = isoOrDateString.includes('T')
    ? isoOrDateString
    : isoOrDateString.replace(' ', 'T') + '+08:00'

  const parsed = new Date(normalized)
  if (Number.isNaN(parsed.getTime())) {
    return isoOrDateString
  }

  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(parsed)
}

export function crowdLevelLabel(level: 'quiet' | 'moderate' | 'crowded' | null): string {
  if (level === 'quiet') return '寬敞安靜'
  if (level === 'moderate') return '適中微忙'
  if (level === 'crowded') return '接近客滿'
  return '尚無回報'
}

export function mrtLineBadgeStyle(lineCode: string): { bg: string; label: string } {
  switch (lineCode) {
    case 'BR':
      return { bg: '#B57B2E', label: '文湖線' }
    case 'R':
      return { bg: '#C6362F', label: '淡水信義線' }
    case 'G':
      return { bg: '#1F7A4C', label: '松山新店線' }
    case 'O':
      return { bg: '#D48A1C', label: '中和新蘆線' }
    case 'BL':
      return { bg: '#1E63A6', label: '板南線' }
    default:
      return { bg: '#5C584F', label: lineCode }
  }
}
