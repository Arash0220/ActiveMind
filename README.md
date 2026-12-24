# ActiveMind Android test app

## Firebase setup

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. In **Build → Authentication → Sign-in method**, enable **Email/Password**.
3. In **Project settings → General**, add a **Web app** to the project.
4. Copy the web app configuration values into a new `.env.local` file, using
   the variable names in `.env.example`. The Firebase web config is app
   configuration, not a server password; never put service-account keys in the
   app.
5. In **Authentication → Settings → Authorized domains**, ensure `localhost`
   is listed.

Until the Firebase values are configured, account creation, sign-in, and
password reset are intentionally unavailable. Workout data remains local to
the device; Firebase Authentication does not sync that data.

## Build and run

Install Node.js LTS, then run:

```powershell
npm install
npm run build
npx cap add android
npm run android:sync
npx cap run android
```

To create a debug APK after syncing:

```powershell
.\android\gradlew.bat assembleDebug
```

The APK is written to
`android\app\build\outputs\apk\debug\app-debug.apk`. This is a debug build for
testing, not a signed Play Store release.

Android asks for notification permission before scheduling alerts. Timer
notifications use an exact alarm when Android allows it; if exact alarms are
not allowed, the app explains how to enable them. The 9 AM reminder is a
repeating local notification. Device notification/sound settings can still
silence either alert.
