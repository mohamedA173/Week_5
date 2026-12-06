# SalahNow Code Guide

This guide explains how the SalahNow code works: what each part does, how the parts connect, and where the security controls are. Every source file also has comments at the top and on its important functions.

## 1. The big picture

SalahNow is a React Native app built with Expo and TypeScript. The code is split into four layers, and each one only talks to the layer next to it:

```
Screens (what the user sees)
   |  read data, call actions
   v
useSalahNow hook (app state and rules)
   |                     |
   v                     v
Logic (pure functions)   Services (phone APIs)
prayer times, streaks,   storage, notifications,
notification plans,      location
validation
```

- **Screens** only draw things and call functions. They never touch storage or the phone directly.
- **The hook** (`src/hooks/useSalahNow.ts`) holds all the state and decides what happens when the user does something.
- **Logic** files are pure functions, which means they don't use any phone features. That's why they can be tested on a computer without a phone.
- **Services** are the only files that talk to the phone (storage, notifications, GPS).

I set it up this way so that the rules of the app (like "you can't log a prayer before it starts") live in one place and can be tested, instead of being spread across screens.

## 2. Where everything is

| Feature | Requirement | Main files |
|---|---|---|
| First-time setup | FR-2 | `screens/OnboardingScreen.tsx`, `finishOnboarding` in `hooks/useSalahNow.ts` |
| Prayer times and countdown | FR-3 | `logic/prayerTimes.ts`, `screens/HomeScreen.tsx` |
| Reminders before prayer | FR-4 | `logic/notificationPlan.ts`, `services/notifications.ts` |
| Turn reminders on or off per prayer | FR-5 | `screens/SettingsScreen.tsx`, `logic/notificationPlan.ts` |
| Check-ins after prayer | FR-6 | `logic/notificationPlan.ts`, `services/notifications.ts` |
| Logging prayers (screen and notification) | FR-7 | `writeLog` and `logPrayer` in `hooks/useSalahNow.ts` |
| Daily goal | FR-8 | `screens/SettingsScreen.tsx`, `logic/streaks.ts` |
| History and streaks | FR-9 | `screens/HistoryScreen.tsx`, `logic/streaks.ts` |
| Welcome back message | (from proposal) | `shouldShowWelcomeBack` in `logic/streaks.ts` |
| Settings update right away | FR-10 | `updateSettings` in `hooks/useSalahNow.ts` |
| Delete all my data | FR-11 | `deleteAllData` in `services/storage.ts`, `deleteEverything` in the hook |

## 3. Each part explained

### App.tsx
The entry point. It shows a loading spinner until saved settings load, then shows onboarding if the user hasn't set up yet, and otherwise shows the three tabs. It wraps everything in an `ErrorBoundary` so a crash in a screen shows a "Something went wrong" message instead of a blank app.

### hooks/useSalahNow.ts
The center of the app. Its main jobs:

- **Startup:** loads settings, gets the location, asks for notification permission, and registers the check-in buttons.
- **Clock:** updates `now` every second for the countdown. When the date changes at midnight, logs reload, so the app moves to the new day on its own.
- **Prayer times:** recalculated only when the day, location, or method changes (using `useMemo`), not every second.
- **Notification sync:** whenever settings, location, or logs change, it cancels and rebuilds the reminder schedule.
- **`writeLog`:** the one function that saves a prayer. Both the Home buttons and the notification buttons use it. It checks that the prayer has started, reads the newest saved copy first so two taps can't overwrite each other, saves that day's goal with the log, and then saves.
- **`safely`:** wraps every action that could fail. If something goes wrong, the user sees a message like "Could not save that prayer. Try again." instead of the app crashing.

### logic/prayerTimes.ts
Uses the adhan-js library to calculate prayer times from the date, the coordinates, and the calculation method. Each method (ISNA, Muslim World League, etc.) uses a different sun angle for Fajr and Isha, which is why switching methods changes those two times but not Dhuhr or Maghrib. Hanafi Asr is calculated with a longer shadow length, so it comes later. `hasStarted` is what blocks logging a prayer early.

### logic/notificationPlan.ts
Decides which notifications to schedule. For each enabled prayer that hasn't been logged yet, it makes:
1. a **reminder** a few minutes before the prayer (no buttons, since you can't log a prayer that hasn't started)
2. a **check-in** after the prayer starts, with Prayed / Missed buttons

**Important decision:** iPhones only allow 64 scheduled notifications per app. So instead of scheduling weeks ahead, the app only plans 2 days at a time (20 notifications at most) and rebuilds the plan every time something changes. A check-in is also capped so it always comes at least 5 minutes before the next prayer, because in winter the gap between Maghrib and Isha can be shorter than the check-in delay.

### logic/streaks.ts
- `currentStreak` counts days in a row where the goal was met. If today isn't done yet, it starts counting from yesterday, so the streak doesn't look broken in the middle of the day.
- Each day's log saves the goal the user had that day, so changing the goal later doesn't change whether past days counted.
- `shouldShowWelcomeBack` shows the message after 3+ days without logging. When the user closes it, the time is saved, so it stays closed for that break but can come back after a future break.

### logic/validation.ts
Cleans every value before the app uses it. See the security section below.

### services/storage.ts
Saves data on the phone with AsyncStorage, a simple key-value store. The keys are `settings` and one `log-YYYY-M-D` per day. `deleteAllData` removes only SalahNow's own keys.

### services/notifications.ts
Schedules the notifications from the plan and handles button taps on check-ins. When the user taps **Prayed** or **Missed** on a check-in, `parseCheckInResponse` reads which day and prayer it was for, checks that the data is valid, and the hook logs it. If the app was fully closed when the button was tapped, `getLaunchCheckInAnswer` picks up that tap when the app opens, so it still gets logged.

### services/location.ts
Gets the location from GPS or from a typed city. Coordinates are rounded right away. If GPS is denied, the app uses a default city so it still shows prayer times.

### screens/
- **OnboardingScreen:** first-time setup (location, method, goal, privacy note)
- **HomeScreen:** today's times, countdown, Prayed/Missed buttons, progress, streak, welcome back message
- **HistoryScreen:** last 14 days with colored dots and the streak
- **SettingsScreen:** all settings, test notification, privacy info, delete all my data (asks for confirmation first)

## 4. How data flows

**When the user logs a prayer on Home:**
1. `HomeScreen` calls `logPrayer`
2. `writeLog` checks the prayer has started, then saves it with `saveLogByKey`
3. The `logs` state updates, so Home, History, and the streak update
4. The notification sync rebuilds the schedule, which drops that prayer's check-in

**When the user taps a button on a check-in notification:**
1. The phone opens the app and sends the tap to `onCheckInAnswer` (or `getLaunchCheckInAnswer` if the app was closed)
2. `parseCheckInResponse` checks the data and turns it into a day, prayer, and status
3. The hook only accepts today or yesterday (a late Isha check-in can land after midnight)
4. `writeLog` saves it the same way as above

**When the user changes a setting:**
1. `SettingsScreen` calls `updateSettings`
2. The settings are cleaned by `sanitizeSettings` and saved
3. Prayer times recalculate and the notification schedule rebuilds

## 5. Security and privacy controls

| Control | How it's done | Where |
|---|---|---|
| No secrets in the code | The app has no server or outside API, so there are no keys. The code was scanned for keys, tokens, and passwords. | whole project |
| Data protection | Everything is saved only on the phone. Nothing is sent to a server. | `services/storage.ts` |
| Location privacy | "While using the app" permission only. Coordinates are rounded to about 1 km before being used or saved. | `services/location.ts`, `roundCoord` in `validation.ts` |
| Input validation | Typed cities only allow letters and basic punctuation, 2 to 60 characters. Text boxes also cap input at 60 characters. | `sanitizeCity` in `validation.ts`, screens |
| Validating stored data | Settings and logs are cleaned every time they load. Out-of-range numbers are clamped, unknown values are replaced with defaults, and corrupted JSON is ignored. | `sanitizeSettings`, `sanitizeDayLog`, `safeParse` |
| Validating notification data | Check-in data is checked (real day key, real prayer name, real button) before anything is logged. Only today or yesterday can be logged this way. | `parseCheckInResponse`, `handleCheckInAnswer` |
| Safe storage writes | Logs can only be saved under real `log-` keys, so a bad key can't overwrite settings. | `saveLogByKey` |
| Business rule enforcement | A prayer can't be logged before it starts, even from a notification. | `writeLog` |
| Error handling | Failed actions show a friendly banner. Unexpected crashes are caught by an error boundary. | `safely` in the hook, `ErrorBanner`, `ErrorBoundary` |
| User control of data | Delete all my data removes all of SalahNow's saved data and cancels every notification, after a confirmation. | `deleteAllData`, `deleteEverything`, `SettingsScreen` |
| Dependencies | All libraries are well-known Expo or open source packages. `npm audit` shows 3 moderate warnings in `minimatch`, which is only used by Expo's build tools on the computer and isn't part of the app on the phone. | `package.json` |

**Why there's no login:** In Week 2 I planned to use Firebase for login and cloud storage. I decided to keep everything on the phone instead. Without accounts, there are no passwords to protect and no personal religious data sitting on a server, which actually lowers the privacy risk for this kind of app. The tradeoff is that data doesn't sync between phones and is lost if the app is deleted.

## 6. Tests

Run `npm test`. There are 40 tests in two files:

- `__tests__/logic.test.ts`: prayer times, method and Asr changes, next prayer rollover, blocking early logging, notification plans (count, timing, iOS limit, buttons), streaks, per-day goals, welcome back rules, validation, city formatting
- `__tests__/services.test.ts`: storage save/load, corrupted and tampered data, safe keys, delete all data, and check-in button parsing (uses fake versions of the phone APIs)
