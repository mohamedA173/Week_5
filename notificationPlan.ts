/**
 * notificationPlan.ts — decides WHICH notifications to schedule and WHEN.
 *
 * This is pure logic with no phone APIs, so it can be unit tested.
 * services/notifications.ts takes this plan and actually schedules it.
 *
 * Design decision: iOS only allows 64 pending local notifications per app, so instead
 * of scheduling weeks ahead, we plan a rolling 2-day window (at most 5 prayers x 2
 * notifications x 2 days = 20) and rebuild it whenever the app opens, a setting
 * changes, or a prayer is logged.
 */
import { addDays, capitalize, dayKey } from './dates';
import { getPrayerTimes } from './prayerTimes';
import { DayLog, PRAYERS, PrayerName, Settings } from '../types';

/** Category id for check-ins. Notifications in this category get "Prayed" / "Missed" buttons. */
export const CHECKIN_CATEGORY = 'checkin';

export interface PlannedNotification {
  id: string; // unique and predictable, e.g. "checkin-log-2026-12-6-asr"
  title: string;
  body: string;
  date: Date;
  categoryId?: string;
  // Tells the app which day and prayer to log when the user taps a button on the notification
  data?: { dayKey: string; prayer: PrayerName };
}

export const DAYS_AHEAD = 2;
const CHECKIN_BUFFER_MIN = 5; // a check-in always fires at least 5 minutes before the next prayer

export const buildNotificationPlan = (
  now: Date,
  settings: Settings,
  coords: { latitude: number; longitude: number },
  logs: Record<string, DayLog>
): PlannedNotification[] => {
  const plan: PlannedNotification[] = [];

  for (let d = 0; d < DAYS_AHEAD; d++) {
    const date = addDays(now, d);
    const key = dayKey(date);
    const times = getPrayerTimes(coords.latitude, coords.longitude, date, settings);
    const nextDayFajr = getPrayerTimes(coords.latitude, coords.longitude, addDays(date, 1), settings).fajr;
    const log = logs[key] ?? {};

    PRAYERS.forEach((name, i) => {
      if (!settings.enabledPrayers[name] || log[name]) return; // turned off, or already logged
      const start = times[name];
      const nextStart = i < PRAYERS.length - 1 ? times[PRAYERS[i + 1]] : nextDayFajr;

      // 1) Reminder before the prayer so the user has time to get ready
      const reminderAt = new Date(start.getTime() - settings.reminderOffsetMin * 60_000);
      if (reminderAt > now) {
        plan.push({
          id: `reminder-${key}-${name}`,
          title: `${capitalize(name)} in ${settings.reminderOffsetMin} minutes`,
          body: 'Take a moment to get ready and make wudu.',
          date: reminderAt,
        });
      }

      // 2) Check-in after the prayer starts. Capped so it never lands after the next prayer begins
      //    (for example, the gap between Maghrib and Isha can be short in winter).
      const latest = nextStart.getTime() - CHECKIN_BUFFER_MIN * 60_000;
      const checkInAt = new Date(Math.min(start.getTime() + settings.checkInDelayMin * 60_000, latest));
      if (checkInAt > now && checkInAt > start) {
        plan.push({
          id: `checkin-${key}-${name}`,
          title: `Did you pray ${capitalize(name)}?`,
          body: 'Tap a button to log it. No pressure, just checking in.',
          date: checkInAt,
          categoryId: CHECKIN_CATEGORY,
          data: { dayKey: key, prayer: name },
        });
      }
    });
  }

  return plan.sort((a, b) => a.date.getTime() - b.date.getTime());
};
