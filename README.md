# Cat translator

A phone web app that listens to your cat, watches its body language, and guesses what it means.

- **Sound:** runs entirely on the phone. It waits for a sound louder than the room, then measures length, number of calls, pitch and pitch direction, purr rumble and hiss noise, and matches the sound to seven kinds of cat call.
- **Body language (optional):** when a sound is heard, the app takes one camera frame and asks Google's Gemini to read the ears, eyes, tail and posture, then combine them with the sound. This uses your own Gemini API key from [Google AI Studio](https://aistudio.google.com), kept only in your browser's local storage on your phone. The photo goes only to Google. It uses the newest Gemini Pro model the key can reach and falls back to Flash if Pro isn't available. On Gemini's free tier, Google may use what you send to improve its products.
- **On-phone learning:** the phone runs its own models (Google's free MediaPipe models: YAMNet for sounds, EfficientDet-Lite0 to find the cat, MobileNet V3 to fingerprint the photo). Each Gemini answer, and each correction you tap, becomes a training example stored on the phone. The phone guesses before Gemini answers and tracks how often they agree. Set **Ask Gemini** to "Only when the phone is unsure" or "Never" once it keeps up.
- **Cat-sound check:** YAMNet ignores speech, the TV and other noises. Untick "Only react to cat sounds" if it misses your cat.

It's for fun: cats' meows are individual, and this is a guess, not a translation.

## Use it

Open https://l0chlyn.github.io/cat-translator/ on your phone, tap **Start listening**, and allow the microphone and camera.

To install it as an app: on Android, Chrome menu ⋮ → **Install app** (it then appears in your app drawer). On iPhone, Safari Share → **Add to Home Screen**. Once installed and opened once, it also works offline (phone-only mode).

## Files

- `ondevice.mjs`: the on-phone models and photo memory (IndexedDB)
- `models/`: the three MediaPipe model files (about 22 MB)
- `vendor/mediapipe/`: MediaPipe Tasks 1.3.0 audio and vision runtimes (Apache 2.0)
- `manifest.webmanifest`, `sw.js`, `icons/`: make it installable as an app and let it open offline
- `version.json`: lets open copies of the app notice an update and reload

- `index.html`: the whole app
- `vendor/google-genai.mjs`: Google's official Gen AI SDK (`@google/genai` 3.7.0, web build), bundled for the browser with esbuild

## Android app

`app/` wraps the same files in a real Android app (Capacitor). Every push to `main`
builds it in GitHub Actions and publishes it at
https://github.com/L0chlyn/cat-translator/releases/latest/download/cat-translator.apk

- What the app learns is also written to `learned-1.json` / `learned-2.json` in the
  app's private files, which Android backs up to your Google account (see
  `app/android/app/src/main/res/xml/`). After a reinstall or on a new phone, the app
  restores from them and rebuilds its photo memory from the saved crops.
- "Save a backup file" / "Load a backup file" move everything between the website
  and the app. The API key is never put in backup files.
- The app is signed with `app/cat-translator.keystore`. Its password is only in the
  repository secret `ANDROID_KEYSTORE_PASSWORD`. Keep that password safe: updates and
  Google backup restores only work for apps signed with the same key.
