import {
  formatReservationDateTime,
  normalizeReservationDateTime,
  reservationDateTimeChanged,
} from './reservation-date-time';

const VIENNA_TZ = 'Europe/Vienna';

describe('reservation-date-time utils', () => {
  describe('normalizeReservationDateTime', () => {
    it('normalizes timezone-less summer datetimes as local Vienna time', () => {
      const normalized = normalizeReservationDateTime(
        '2026-07-20T09:00:00',
        VIENNA_TZ,
      );

      expect(normalized.toISOString()).toBe('2026-07-20T07:00:00.000Z');
      expect(
        formatReservationDateTime('2026-07-20T09:00:00', 'HH:mm', VIENNA_TZ),
      ).toBe('09:00');
    });

    it('formats localized mail dates in German', () => {
      expect(
        formatReservationDateTime(
          '2026-05-02T08:00:00.000Z',
          'dddd, DD. MMMM',
          VIENNA_TZ,
          'de',
        ),
      ).toBe('Samstag, 02. Mai');
    });

    it('normalizes timezone-less winter datetimes as local Vienna time', () => {
      const normalized = normalizeReservationDateTime(
        '2026-03-20T09:00:00',
        VIENNA_TZ,
      );

      expect(normalized.toISOString()).toBe('2026-03-20T08:00:00.000Z');
      expect(
        formatReservationDateTime('2026-03-20T09:00:00', 'HH:mm', VIENNA_TZ),
      ).toBe('09:00');
    });

    it('preserves timezone-aware UTC instants', () => {
      const normalized = normalizeReservationDateTime(
        '2026-07-20T07:00:00.000Z',
        VIENNA_TZ,
      );

      expect(normalized.toISOString()).toBe('2026-07-20T07:00:00.000Z');
      expect(
        formatReservationDateTime(
          '2026-07-20T07:00:00.000Z',
          'HH:mm',
          VIENNA_TZ,
        ),
      ).toBe('09:00');
    });

    it('throws on invalid values', () => {
      expect(() =>
        normalizeReservationDateTime('not-a-date', VIENNA_TZ),
      ).toThrow('Invalid reservation datetime');
    });
  });

  describe('reservationDateTimeChanged', () => {
    it('treats raw UTC and API-localized values for the same slot as unchanged', () => {
      expect(
        reservationDateTimeChanged(
          '2026-07-20T07:00:00.000Z',
          '2026-07-20T09:00:00',
          VIENNA_TZ,
        ),
      ).toBe(false);
    });

    it('detects actual reservation time changes', () => {
      expect(
        reservationDateTimeChanged(
          '2026-07-20T07:00:00.000Z',
          '2026-07-20T10:00:00',
          VIENNA_TZ,
        ),
      ).toBe(true);
    });

    it('returns false when a comparison side is missing', () => {
      expect(
        reservationDateTimeChanged(undefined, '2026-07-20T09:00:00', VIENNA_TZ),
      ).toBe(false);
    });
  });
});
