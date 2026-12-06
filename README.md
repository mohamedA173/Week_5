# SalahNow

SalahNow is a mobile prayer companion app for CSC 450 (Computer Science Capstone). It calculates the five daily prayer times for your location, sends a reminder before each prayer and a check-in afterward, and lets you log prayers, set a daily goal, and track your streak. Everything stays on the phone. There's no account and no server.

For a full explanation of how the code works, see **[CODE_GUIDE.md](CODE_GUIDE.md)**.

## What you need

- Node.js (LTS version) from https://nodejs.org
- The free **Expo Go** app on an iPhone or Android phone
- A free Expo account (https://expo.dev/signup)
- The phone and computer on the same Wi-Fi

No API keys or secret configuration are needed. The app doesn't use any outside API.

## How to run it

```
git clone <this repo link>
cd <repo folder>
npm install
npx expo login
npx expo start
```

Scan the QR code. On iPhone, use the Camera app. On Android, open Expo Go and tap **Scan QR code**. Log in to Expo Go with the same Expo account. The first time you open the app, it walks you through setup and then asks for notification permission.

## How to run the tests

```
npm test
```

This runs 40 automated tests (no phone needed) for the prayer time engine, notification scheduling, streaks, input validation, storage, deleting data, and check-in buttons.

## Features

- First-time setup: location (GPS or typed city), calculation method, daily goal
- Today's five prayer times with a live countdown to the next prayer
- Log each prayer as prayed or missed. Buttons stay locked until the prayer starts.
- Reminder before each prayer (5 to 30 minutes, your choice)
- Check-in after each prayer with **Prayed / Missed buttons right on the notification**
- Daily goal (1 to 5) with a streak, plus a 14-day history
- Welcome back message after 3+ days away, with the option to start smaller
- Settings: city, 5 calculation methods, Standard or Hanafi Asr, reminder timing, reminders on or off per prayer
- Delete all my data

## Project structure

```
App.tsx                        Layout: onboarding, tabs, tab bar
src/
  types.ts                     Shared types
  hooks/useSalahNow.ts         All app state and actions; connects screens to logic and services
  logic/                       Pure logic, no phone APIs, unit tested
    prayerTimes.ts             Prayer time engine (adhan-js)
    notificationPlan.ts        Decides which reminders and check-ins to schedule
    streaks.ts                 Streaks, history, welcome back rules
    validation.ts              Input validation, sanitizing, default settings
    dates.ts                   Date helpers
  services/                    Talks to the phone
    storage.ts                 Saves and loads data (AsyncStorage), delete all data
    notifications.ts           Schedules notifications, handles check-in buttons
    location.ts                GPS and city lookup
  screens/                     Onboarding, Home, History, Settings
  components/                  Theme, error banner, error boundary
__tests__/                     Automated tests
```

## Main libraries

| Library | Used for |
|---|---|
| React Native + Expo (TypeScript) | Cross-platform mobile app |
| adhan | Prayer time calculation, done on the phone |
| expo-location | Location permission, GPS, city lookup |
| expo-notifications | Local reminders and check-ins with buttons |
| @react-native-async-storage/async-storage | Saving data on the phone |
| react-native-safe-area-context | Keeping content clear of the notch and home bar |
| Jest + ts-jest | Automated tests |

## Security and privacy summary

- No account, no server, no API keys or secrets in the code
- Location: "while using the app" permission only, rounded to about 1 km, never sent anywhere
- All stored data and all user input is validated before it's used
- Check-in button data is validated before anything gets logged
- Errors show a friendly message instead of crashing; an error boundary catches unexpected crashes
- Users can permanently delete all their data from Settings
- `npm audit` shows 3 moderate warnings in `minimatch`, which is only part of Expo's build tools on the computer and isn't included in the app on the phone

More detail is in CODE_GUIDE.md.
