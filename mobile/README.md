# Ruach School app (Flutter)

One app for Android and iPhone. After sign-in it opens the **student** screens or the
**pastor** screens, depending on who signed in. It talks to the same API as the website
(`https://www.ruachschool.com/api` by default).

## Screens

- **Students:** Home, Covenant time (devotional, poll, daily insight), Attendance and
  reasons, Camps, Engagement, My group, More (links to classes, quizzes, audio, giving and
  the rest of the website), notifications.
- **Pastors:** Home (stats, who needs a call), Attendance register, Lateness and absence
  reasons, My students and each student's page.
- Admins are sent to the website.

## Run and build

```bash
flutter pub get
flutter run                       # on a connected phone or emulator
flutter build apk --release       # Android APK  -> build/app/outputs/flutter-apk/app-release.apk
flutter build appbundle --release # Play Store   -> build/app/outputs/bundle/release/app-release.aab
flutter build ipa --release       # iPhone (needs a Mac with Xcode and an Apple Developer account)
```

To point the app at a local API while testing:

```bash
flutter run --dart-define=API_URL=http://localhost:8000/api --dart-define=SITE_URL=http://localhost:3000
```

## Signing (Android)

Release builds are signed with the upload key named in `android/key.properties`.
That file and the `.jks` key are **never committed** (see `android/.gitignore`).
Keep a safe backup of both: without them you cannot publish updates to the same Play
Store listing. If `key.properties` is missing, release builds fall back to the debug key.

## App icon

Generated from `assets/images/logo.png` with `dart run flutter_launcher_icons`.

## Fonts

Oswald and Inter, under the SIL Open Font License (see `assets/fonts/OFL-*.txt`).
