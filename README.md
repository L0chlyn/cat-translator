# Cat translator

A phone web app that listens to your cat, watches its body language, and guesses what it means.

- **Sound:** runs entirely on the phone. It waits for a sound louder than the room, then measures length, number of calls, pitch and pitch direction, purr rumble and hiss noise, and matches the sound to seven kinds of cat call.
- **Body language (optional):** when a sound is heard, the app takes one camera frame and asks Claude to read the ears, eyes, tail and posture, then combine them with the sound. This uses your own Anthropic API key, kept only in your browser's local storage on your phone. The photo goes only to Anthropic.
- **Learning:** tell it what your cat actually meant, and it weighs your cat's own sounds more over time (stored on your phone).

It's for fun: cats' meows are individual, and this is a guess, not a translation.

## Use it

Open the GitHub Pages link on your phone in Safari or Chrome, tap **Start listening**, and allow the microphone and camera. To add it to your home screen, use Share → Add to Home Screen (iPhone) or ⋮ → Add to Home screen (Android).

## Files

- `index.html`: the whole app
- `vendor/anthropic-sdk.mjs`: the official Anthropic TypeScript SDK (`@anthropic-ai/sdk` 1.17.0), bundled for the browser with esbuild
