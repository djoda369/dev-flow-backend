import dayjs from './dayjs';
import { env } from '../env';
import { Logger } from './logger';

const log = new Logger(__filename);

/**
 * Convert local datetime string to UTC Date object
 * @param localDateTimeString - Local datetime string (e.g., "2025-10-06T09:00:00")
 * @param timezone - Timezone (defaults to app timezone)
 * @returns UTC Date object
 */
export function localToUtc(
  localDateTimeInput: string | Date,
  timezone: string = env.timezone.default,
): Date {
  const localDateTimeString =
    typeof localDateTimeInput === 'string'
      ? localDateTimeInput
      : dayjs(localDateTimeInput).format('YYYY-MM-DDTHH:mm:ss');

  const utcDate = dayjs.tz(localDateTimeString, timezone).utc().toDate();

  log.info(
    `localToUtc -> input=${localDateTimeString}, timezone=${timezone}, utc=${utcDate.toISOString()}`,
  );

  return utcDate;
}

/**
 * Convert UTC Date object to local datetime string
 * @param utcDate - UTC Date object
 * @param timezone - Timezone (defaults to app timezone)
 * @returns Local datetime string
 */
export function utcToLocal(
  utcDate: Date,
  timezone: string = env.timezone.default,
): string {
  return dayjs(utcDate).tz(timezone).format('YYYY-MM-DDTHH:mm:ss');
}

/**
 * Convert UTC Date object to local Date object (for display purposes)
 * @param utcDate - UTC Date object
 * @param timezone - Timezone (defaults to app timezone)
 * @returns Local Date object
 */
export function utcToLocalDate(
  utcDate: Date,
  timezone: string = env.timezone.default,
): Date {
  return dayjs(utcDate).tz(timezone).toDate();
}

/**
 * Get current date/time in local timezone
 * @param timezone - Timezone (defaults to app timezone)
 * @returns Local Date object
 */
export function nowInTimezone(timezone: string = env.timezone.default): Date {
  return dayjs().tz(timezone).toDate();
}

/**
 * Format date for display in local timezone
 * @param date - Date to format
 * @param format - Format string (defaults to 'YYYY-MM-DD HH:mm')
 * @param timezone - Timezone (defaults to app timezone)
 * @returns Formatted date string
 */
export function formatInTimezone(
  date: Date,
  format: string = 'YYYY-MM-DD HH:mm',
  timezone: string = env.timezone.default,
): string {
  return dayjs(date).tz(timezone).format(format);
}

/**
 * Transform UTC date to local timezone ISO string
 * @param utcDate - UTC Date object
 * @param timezone - Timezone (defaults to app timezone)
 * @returns Local datetime string in ISO format
 */
export function utcToLocalIso(
  utcDate: Date,
  timezone: string = env.timezone.default,
): string {
  return dayjs(utcDate).tz(timezone).format('YYYY-MM-DDTHH:mm:ss');
}
