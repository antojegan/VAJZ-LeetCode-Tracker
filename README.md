# VAJZ - LeetCode Tracker

VAJZ tracks LeetCode assignments by group, shows completion in a dashboard, and exports progress to CSV. The project includes a React web app, a Node.js API, and an Android app.

## Run the web app

Install Node.js 24 LTS and npm. Use two terminals and keep both running.

**Terminal 1 · Backend**

```sh
cd backend
npm ci
npm start
```

The API listens on port 5000. If local MongoDB is unavailable, the backend creates `backend/db.json` for local storage. To use MongoDB, run `docker compose up -d` from the project root before starting the backend. That requires Docker with Compose. The default database is `leetcode_tracker` on port 27017.

**Terminal 2 · Frontend**

```sh
cd frontend
npm ci --legacy-peer-deps
npm run dev
```

Open http://localhost:5173. Create a group, add a LeetCode profile and an assignment, then sync the profile. Sync requires internet access and checks recent accepted submissions. Previously recorded completions remain stored.

## Run the Android app

1. Open `android-kc-leetcode` in Android Studio.
2. Select JDK 21 for Gradle, install Android SDK Platform 36, and let Gradle sync.
3. Select an emulator or device running Android API 24 or later and click **Run**.

For a debug APK from the Android project directory, run `./gradlew assembleDebug` on macOS or Linux, or `gradlew.bat assembleDebug` on Windows. Find the APK under `app/build/outputs/apk/debug/`.

The Android app uses its own bundled assignment data and starts with an empty student list. Run the web app to import profiles and sync progress with LeetCode.

## Download the complete source package

[Download VAJZ-source.zip](VAJZ-source.zip) and extract it. Run the commands above from the extracted folder containing `backend`, `frontend`, and `android-kc-leetcode`.
