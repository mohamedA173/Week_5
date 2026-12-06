# How the SalahNow Code Works

This explains how my code is set up, what each part does, and how everything connects. Every file also has comments at the top and on the important functions.

## The basic idea

I split the app into 4 parts so each one has its own job:

```
Screens (what you see)
   |
   v
useSalahNow (the brain of the app)
   |              |
   v              v
Logic          Services
(the math      (the parts that
and rules)     talk to the phone)
```

- **Screens** just show stuff and react when you tap buttons. They don't save anything themselves.
- **useSalahNow** keeps track of everything and decides what happens when you do something.
- **Logic** is all the math and rules, like prayer times and streaks. These don't use the phone at all, which is why I can test them on my laptop.
- **Services** are the only files that talk to the phone, for saving data, notifications, and location.

I set it up this way so all the rules are in one place, like "you can't log a prayer before it starts," instead of being spread out over a bunch of screens.

## Where to find each feature

| Feature | Requirement | Where it is |
|---|---|---|
| Setup screen | FR-2 | screens/OnboardingScreen.tsx |
| Prayer times and countdown | FR-3 | logic/prayerTimes.ts, screens/HomeScreen.tsx |
| Reminders | FR-4 | logic/notificationPlan.ts, services/notifications.ts |
| Turning reminders on and off | FR-5 | screens/SettingsScreen.tsx |
| Check-ins | FR-6 | logic/notificationPlan.ts, services/notifications.ts |
| Logging prayers | FR-7 | hooks/useSalahNow.ts |
| Daily goal | FR-8 | screens/SettingsScreen.tsx, logic/streaks.ts |
| History and streaks | FR-9 | screens/HistoryScreen.tsx, logic/streaks.ts |
| Settings updating right away | FR-10 | hooks/useSalahNow.ts |
| Delete all my data | FR-11 | services/storage.ts, screens/SettingsScreen.tsx |

## What each file does

**App.tsx** is where the app starts. It shows a loading circle until your settings load, then shows the setup screen if you're new, or the Home, History, and Settings tabs if you're not. It's also wrapped in an error screen, so if something crashes you get a "Something went wrong" message instead of a blank app.

**hooks/useSalahNow.ts** is the brain. When the app opens, it loads your settings, gets your location, and sets up notifications. It updates the clock every second for the countdown, and when the date changes at midnight it switches to the new day on its own. Anytime you change a setting or log a prayer, it reschedules your reminders. Every prayer log goes through one function called writeLog, whether you tap a button on Home or on a notification. That way they both follow the same rules.

**logic/prayerTimes.ts** figures out the prayer times using a library called adhan. It uses the date, your location, and your calculation method. Each method uses a different sun angle for Fajr and Isha, which is why switching methods only changes those two times. This file also has hasStarted, which is what stops you from logging a prayer before it starts.

**logic/notificationPlan.ts** decides which notifications to send and when. For every prayer you haven't logged yet, it makes a reminder before the prayer and a check-in after it. Only the check-ins get Prayed and Missed buttons, since you can't log a prayer that hasn't started. iPhones only let an app have 64 scheduled notifications at a time, so the app only plans 2 days ahead (20 notifications max) and redoes the plan every time something changes. It also makes sure a check-in always comes at least 5 minutes before the next prayer, since in winter Maghrib and Isha can be really close together.

**logic/streaks.ts** counts your streak, which is how many days in a row you hit your goal. If you haven't hit your goal yet today, it starts counting from yesterday so your streak doesn't look broken in the middle of the day. Each day saves the goal you had that day, so changing your goal later doesn't change your old days. This file also decides when to show the welcome back message, which shows after 3 or more days of not logging.

**logic/validation.ts** checks everything before the app uses it. There's more about this in the security section.

**services/storage.ts** saves your settings and logs on the phone using AsyncStorage. Your settings are saved under "settings," and each day gets saved as something like "log-2026-12-6." The delete function only removes SalahNow's own data.

**services/notifications.ts** schedules the notifications and handles the buttons on check-ins. When you tap Prayed or Missed, it reads which day and prayer it was for, makes sure that info is real, and then logs it. If the app was completely closed when you tapped the button, it still picks it up when the app opens.

**services/location.ts** gets your location from GPS or from a city you type in. It rounds the location right away. If you don't allow location, the app uses Minneapolis as a backup so it still shows prayer times.

**screens/** has the 4 screens. That's the setup screen, Home (times, countdown, buttons, streak), History (your last 14 days), and Settings (all your options plus the delete button).

## How data moves through the app

**When you log a prayer on Home:** the screen calls logPrayer, writeLog checks that the prayer already started and then saves it, Home and History update with the new log, and the app reschedules your notifications so that prayer's check-in goes away.

**When you tap a button on a check-in:** the phone opens the app and passes the tap along, the app checks that the info is real, it makes sure it's for today or yesterday (a late Isha check-in can come after midnight), and then writeLog saves it just like above.

**When you change a setting:** Settings sends the change, it gets checked and saved, and then the prayer times and notifications update.

## Security and privacy

| What | How I did it | Where |
|---|---|---|
| No secrets | There's no server or outside API, so there are no keys or passwords. I searched the code to make sure. | whole project |
| Data stays on the phone | Nothing gets sent to a server | services/storage.ts |
| Location privacy | Only asks for location while the app is open, and rounds it to about 1 km | services/location.ts |
| Checking what you type | City names can only have letters and basic punctuation, 2 to 60 characters | logic/validation.ts |
| Checking saved data | If saved data is broken or out of range, the app uses a safe default instead of crashing | logic/validation.ts, services/storage.ts |
| Checking notification buttons | Only logs a real prayer for today or yesterday | services/notifications.ts, hooks/useSalahNow.ts |
| Safe saving | Logs can only be saved under real "log-" names, so they can't overwrite settings | services/storage.ts |
| No early logging | You can't log a prayer before it starts, even from a notification | hooks/useSalahNow.ts |
| Error handling | Shows a message when something fails, plus a crash screen with a try again button | hooks/useSalahNow.ts, components/ |
| Delete your data | Erases everything and cancels all reminders, after you confirm | services/storage.ts, screens/SettingsScreen.tsx |
| Packages | npm audit found 3 moderate warnings in minimatch, but that's only part of Expo's tools on my laptop, not the app on the phone | package.json |

**Why there's no login:** In Week 2 I planned to use Firebase so people could make accounts. I decided to keep everything on the phone instead. Prayer history is personal, so not having it on a server is actually safer, and without accounts there are no passwords to protect. The downside is your data doesn't back up or move to a new phone.

## Tests

Run `npm test` to run all 40 tests. They're in 2 files:

- **logic.test.ts** tests prayer times, changing methods, the next prayer after Isha, blocking early logging, notification timing, streaks, the welcome back message, and checking input
- **services.test.ts** tests saving and loading, broken data, deleting data, and the check-in buttons. It uses fake versions of the phone features so it can run on a laptop.
