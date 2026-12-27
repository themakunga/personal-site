export function formatPostDate(
  date: Date | string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
) {
  return new Date(date).toLocaleDateString(locale, { ...options, timeZone: 'UTC' })
}

export function formatRelativeDay(date: Date | string, locale: string, now: Date) {
  const value = new Date(date)
  const day = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate())
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
    (day - today) / 86_400_000,
    'day',
  )
}
