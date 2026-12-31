# Chess Game Review

Review completed Chess.com or PGN games on Android with Stockfish 19 running locally. Study move classifications, accuracy and estimated game ratings, then practice against the engine without a subscription or cloud analysis.

**[↓ Download v1.9](https://github.com/nas007-lab/chess-game-review/releases/download/v1.9/Chess-Game-Review-1.9.apk)** · [Release notes](https://github.com/nas007-lab/chess-game-review/releases/tag/v1.9) · [SHA-256 checksums](https://github.com/nas007-lab/chess-game-review/releases/download/v1.9/SHA256SUMS.txt)

Android 10+ · ARM64 · signed APK

[![Chess Game Review: Stockfish 19 and two demonstration game-review screens](screenshots/share-card.png)](https://github.com/nas007-lab/chess-game-review/releases/tag/v1.9)

Chess Game Review is an independent Android app that runs Stockfish 19 directly on your device. It retrieves completed public Chess.com games through the documented read-only archive API, or imports completed PGNs. It is not affiliated with or endorsed by Chess.com.

## Quick start

1. Install the APK.
2. Import a completed PGN or enter a public Chess.com username to fetch finished games.
3. Choose a game and run review, or play against Stockfish offline.

## Screenshots

Actual app-interface captures using the built-in demonstration game and simulated local-play test fixture. No personal games or account information.

<p>
  <img src="screenshots/review-summary.png" width="245" alt="Completed demo game review summary" />
  <img src="screenshots/move-review.png" width="245" alt="Move-by-move review with local engine evaluation" />
  <img src="screenshots/engine-play.png" width="245" alt="Offline chess game with Stockfish on a walnut board" />
</p>

Review results · Move-by-move review · Offline engine play

## Download

The free, noncommercial **v1.9** release supports Android 10+ (API 29) on ARM64 devices. Download the signed APK from the repository's Releases page. A new installation starts with an empty archive and no configured account. Android may ask permission to install from your download source.

## Features
- On-device Stockfish 19: offline game review and engine opponents.
- Completed-game archive sync, PGN import/export, move-by-move review, evaluation graph, move classifications, local accuracy and estimated game rating.
- Eight opponent profiles (800 through 2500); play as White, Black or random, with legal move validation, saved games, and automatic completed-game archiving.
- Tap or drag moves; short slide animations; queue up to eight premoves. Each is validated against the real position before execution.
- Four boards (Green & White, Walnut, Slate, Black & White) and three piece styles (Staunty, Cardinal, Classic). Default Walnut and Cardinal.
- No ads, accounts, telemetry, cloud analysis, or live-game assistance. See [Privacy](PRIVACY.md).

## Important limitations
The review's classification, accuracy and game-rating algorithms are independent heuristics, not Chess.com's proprietary implementation. Bot ratings are nominal engine targets, not measured human Elo: 800 and 1200 use experimental shallow search profiles because the native Stockfish 19 UCI Elo range starts at 1320. Review time and engine strength vary with hardware. A public archive may lag by up to 12 hours. Standard chess only, maximum 600 half-moves per game. Tests include real Stockfish Linux UCI runs and browser UI tests with a mocked Android bridge; physical-device runtime and human-Elo calibration have not been independently verified.

## Build from source
Requires Linux, Java, Python 3, ZIP utilities, Android SDK 35 platform/build tools, and Eclipse ECJ 3.40.0. Set `ANDROID_BUILD_TOOLS`, `ANDROID_PLATFORM_JAR`, and `ECJ_JAR` to your installed tools. Execute:
```sh
bash fetch-engine.sh
bash build.sh
```
The first command downloads the official Stockfish 19 Android ARM64 universal release and verifies its SHA-256. The build script creates a local signing key if needed; a locally signed APK cannot update an installation signed with another key. Do not share or commit your signing credentials.

For unit tests, run `node test-rating.cjs`, `node test-grading.cjs` and `node test-premove.cjs`. For v1.9 UI tests, install `playwright` in the project and `@sparticuz/chromium@131` under `testdeps`, then run `node test-v19.cjs` and `node test-v19-review.cjs` sequentially. Native UCI tests require a compatible official Stockfish 19 executable.

## Licenses and credits

The original application source is made available for inspection; no blanket open-source or commercial-use grant is applied to third-party assets. The distributed artwork includes noncommercial-only material. See [third-party notices](THIRD_PARTY_NOTICES.md) before reuse. Stockfish is an independent GPLv3 UCI subprocess, with license and upstream source included. No Chess.com artwork or proprietary engine is bundled.

## AI-assisted development

Developed under human direction with AI assistance from OpenAI ChatGPT and Codex. Project design, decisions and release approval remain human-led.

## Frequently asked questions

**Do I need a Chess.com login or subscription?** No. Public games can be retrieved using a username. A completed PGN works without an account.

**Does it work offline?** Review and engine play run on the device; importing from the public Chess.com archive requires an internet connection.

**Are the move ratings identical to Chess.com?** No. This independent app uses its own grading and rating estimates.

## Feedback and related apps

If the app is useful, consider starring it on GitHub so other people can find it. [Report a reproducible bug or suggest an improvement](https://github.com/nas007-lab/chess-game-review/issues/new/choose). Please omit private links, account names, serial numbers and personal files from reports.

Other projects: [Watt](https://github.com/nas007-lab/watt) · [Android to Windows Backup](https://github.com/nas007-lab/android-to-windows-backup).
