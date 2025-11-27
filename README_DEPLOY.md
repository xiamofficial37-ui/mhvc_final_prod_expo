
# Micro-Habit Voice Coach — Full Production Pack (Server + Expo Mobile)

This package contains two main folders:
- `server/` — Node/Express server. Supports S3 uploads when AWS env vars are set; otherwise saves to local disk.
- `mhvc-mobile/` — Expo managed app. Uses `expo-av` for recording and uploads to server `/api/upload` endpoint.

## Quick plan I executed for you (what's included)
1. Server that supports S3 (env vars) or local disk fallback.
2. Expo mobile app wired to the server endpoint via `EXPO_PUBLIC_API_BASE` env var.
3. EAS config for production builds and upload instructions.

---

## Step 0 — Unzip and inspect
Unzip this archive and open the folder. Example path: `D:\mhvc_final_prod_expo`

## Step 1 — Deploy the server to Render (quick)
1. Push the `server` folder to GitHub (we already have full project in your repo). For Render, you can point the service to the root of that repo.
2. In Render create a **Web Service** -> Connect to your GitHub repo -> Use the following commands:
   - Build command:
     ```bash
     cd server && npm install
     ```
   - Start command:
     ```bash
     cd server && npm install && node index.js
     ```
3. Add environment variables (in Render dashboard -> Environment):
   - (optional) `OPENAI_API_KEY` = <your openai key>
   - To enable S3 uploads (recommended): `AWS_BUCKET`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
4. Deploy. Render will provide a public URL such as `https://<your-service>.onrender.com`.
5. Note the URL — you'll use it in the mobile app as `EXPO_PUBLIC_API_BASE` during EAS build.

## Step 2 — Prepare Expo app locally (testing)
On your dev machine (Windows), run:

```bash
# Install dependencies
cd mhvc-mobile
npm install

# Start Expo dev server
npm start
# or
expo start
```

In the shell you'll be able to run on device via Expo Go (Android) or simulator (iOS).

To test API calls locally, set the environment variable for Expo dev:
```bash
# Linux / mac
export EXPO_PUBLIC_API_BASE="https://<your-render-url>"
# Windows PowerShell
$env:EXPO_PUBLIC_API_BASE="https://<your-render-url>"
npm start
```

Then onboard, generate a task, record, and check that the server receives uploads (`/uploads` on Render if using local disk; otherwise the S3 bucket if enabled).

## Step 3 — Configure EAS for production builds
1. Install EAS CLI:
```bash
npm install -g eas-cli
eas login
```

2. Configure project:
```bash
cd mhvc-mobile
eas build:configure
# set slug, owner, and platform choices (managed)
```

3. For environment variables to be available at build time (EXPO_PUBLIC_API_BASE), set them in eas.json or in Expo project settings:
```bash
# Example: set a build-time env var in EAS (or set in app config)
eas secret:create EXPO_PUBLIC_API_BASE "https://<your-render-url>"
```

## Step 4 — Build (EAS)
Make sure you have Apple Developer + Google Play accounts for store submission.

```bash
# Android
eas build -p android --profile production

# iOS
eas build -p ios --profile production
```

EAS will provide downloadable artifacts (AAB for Android and .ipa for iOS).

## Step 5 — Submit to stores
Use `eas submit` or upload manually to Play Console / App Store Connect.

Android:
```bash
eas submit -p android --latest
```

iOS:
```bash
eas submit -p ios --latest
```

You will need credentials:
- Google: Service account JSON for Play Console submission (upload key & play console access).
- Apple: App Store Connect API key or Apple ID and app-specific passwords.

## Security & Notes
- For production, I strongly recommend enabling S3 uploads (set AWS env vars in Render) and securing endpoints (authentication).
- Add privacy policy URL in App Store and Play Store metadata.
- Add microphone usage description in app.json if you customize further.

---
If you want, I can also:
- Push `server/` and `mhvc-mobile/` as separate repos and create Render + EAS configuration files for you.
- Walk you step-by-step through Render dashboard creating the service and setting env vars (I can produce a script for Render CLI).
