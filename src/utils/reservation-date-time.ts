import dayjs from './dayjs';
import 'dayjs/locale/de';

const ISO_TIMEZONE_SUFFIX = /(Z|[+-]\d{2}:\d{2})$/i;

/**
 * Normalize reservation date input to a canonical instant.
 * - Date objects and timezone-aware strings are treated as exact instants.
 * - Timezone-less strings are treated as local times in the provided timezone.
 */
export function normalizeReservationDateTime(
  value: Date | string,
  timezone: string,
): Date {
  if (value instanceof Date) {
    if (isNaN(value.getTime())) {
      throw new Error('Invalid reservation datetime: Date is invalid');
    }

    return new Date(value.getTime());
  }

  let parsed;

  try {
    parsed = ISO_TIMEZONE_SUFFIX.test(value)
      ? dayjs(value)
      : dayjs.tz(value, timezone);
  } catch (error) {
    throw new Error(`Invalid reservation datetime: ${value}`);
  }

  if (!parsed.isValid()) {
    throw new Error(`Invalid reservation datetime: ${value}`);
  }

  return parsed.toDate();
}

export function formatReservationDateTime(
  value: Date | string,
  format: string,
  timezone: string,
  locale?: string,
): string {
  const formatter = dayjs(normalizeReservationDateTime(value, timezone)).tz(
    timezone,
  );

  return (locale ? formatter.locale(locale) : formatter).format(format);
}

export function reservationDateTimeChanged(
  previous: Date | string | undefined,
  current: Date | string | undefined,
  timezone: string,
): boolean {
  if (!previous || !current) {
    return false;
  }

  return (
    normalizeReservationDateTime(previous, timezone).getTime() !==
    normalizeReservationDateTime(current, timezone).getTime()
  );
}
