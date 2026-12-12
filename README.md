# AppLock (Without Tracking)

A privacy-first Android App Locker built with **React Native** and **native Kotlin**. It locks selected apps instantly using Android's `AccessibilityService` and a native `WindowManager` overlay—**without storing app-usage history, analytics, or requiring internet access in release builds**.

---

## Privacy Guarantee ("Without Tracking")

- **Zero Network Permissions in Release:** `android.permission.INTERNET` is scoped strictly to `AppLock/android/app/src/debug/AndroidManifest.xml` for Metro during development. Release APKs cannot make network requests.
- **No Usage History Stored:** `AppLockAccessibilityService` inspects only the current foreground package name in memory to decide whether to show the lock overlay. No timestamps, launch counts, or logs are ever persisted.
- **Local Salted SHA-256 PINs:** Your Master PIN and optional per-app PINs are salted with `SecureRandom` and hashed with SHA-256 locally in `SharedPreferences`.

---

## Features

- **Instant Native Lock Overlay (<100ms):** Uses `TYPE_WINDOW_STATE_CHANGED` + a Kotlin `WindowManager` overlay (`TYPE_ACCESSIBILITY_OVERLAY` / `TYPE_APPLICATION_OVERLAY`) so locked apps are covered immediately with zero JS-boot lag.
- **Per-App Customization:**
  - Set a **custom 4–6 digit PIN** per app (or inherit the Master PIN).
  - Choose a **lock screen style** per app:
    - **Classic Black** — Pure `#000000` canvas with white keypad
    - **Clean White** — High-contrast light keypad
    - **Dimmed Cover** — Translucent dark overlay
    - **Fake "App Stopped" Screen** — Displays a realistic crash dialog; long-press the title or button to reveal the PIN keypad
- **Self-Protection & Anti-Tamper:**
  - Re-locks AppLock itself whenever it returns from the background (`AppState`).
  - Auto-locks Android **Settings**, **Package Installer**, and **Play Store** when *Protect Settings & Installer* is enabled.
  - Intercepts the hardware **Back** button on the lock overlay and redirects to the Home screen.
  - Clears unlocked app sessions automatically when the screen turns off (`Intent.ACTION_SCREEN_OFF`).
- **PIN-Gated Log Out & Uninstall:**
  - Dedicated **Log Out** tab requiring your Master PIN before resetting locks or launching Android's uninstall prompt.

---

## Tech Stack

- **UI / JS Layer:** React Native `0.84.1`, React `19.2.3`, TypeScript
- **Native Android Engine:** Kotlin (`AccessibilityService`, `WindowManager`, `BroadcastReceiver`, `PackageManager`)
- **Storage:** Android `SharedPreferences` with salted SHA-256 PIN hashing

---

## Installation & Setup Guide

### 1. Prerequisites

- **Node.js `>= 22.11.0`** (required by React Native `0.84.1` CLI — `util.styleText` will fail on Node `< 20.12.0`)
- **JDK 17** (or Android Studio's bundled JBR)
- **Android Studio / Android SDK** with `ANDROID_HOME` configured and `adb` available in `PATH`
- **Android Device or Emulator** (API 24+ recommended) with USB Debugging enabled

### 2. Clone & Install Dependencies

```bash
git clone https://github.com/mdfaisalahmed057/app-lock-without-tracking.git
cd app-lock-without-tracking/AppLock
npm install
```

### 3. Windows Users: Avoid the 260-Character `MAX_PATH` CMake Error

React Native's New Architecture compiles native C++ code via Ninja/CMake. If your repository is in a deep folder path on Windows, `ninja.exe` may fail with `Filename longer than 260 characters`.

Map a short virtual drive letter (e.g. `X:`) to `AppLock` using `subst` before building:

```powershell
subst X: "C:\path\to\app-lock-without-tracking\AppLock"
cd X:\
Remove-Item -Recurse -Force android\app\.cxx -ErrorAction SilentlyContinue
```

*(You can remove the virtual drive later with `subst X: /D`.)*

### 4. Run on Android (Debug)

1. Connect an Android device (or start an Android Emulator) and verify with:
   ```bash
   adb devices
   ```
2. Start Metro bundler in one terminal (inside `AppLock/` or `X:\`):
   ```bash
   npm start
   ```
3. Build and install the Android app in a second terminal:
   ```bash
   npm run android
   ```

### 5. Build a Standalone Release APK (Zero Network Permissions)

```bash
cd AppLock/android
./gradlew assembleRelease   # Windows: .\gradlew.bat assembleRelease
```

The release APK will be generated at:
`AppLock/android/app/build/outputs/apk/release/app-release.apk`

---

## First-Time App Setup on Your Phone

1. **Welcome Screen:** Tap **Get Started**.
2. **Permissions:**
   - **Detect When Locked Apps Open (Required):** Tap **Turn On App Detection**, find **AppLock** in Android's Accessibility list, and turn it on.
   - **Keep AppLock Running (Recommended):** Tap **Allow Background Running** to exempt AppLock from battery optimization.
3. **Create Master PIN:** Enter and confirm a 4-digit PIN.
4. **Lock Apps:**
   - Use the switch on any app row to lock/unlock it immediately.
   - Tap any app row to set a **custom PIN** or choose a **lock screen style**.
   - Use the top **AppLock is On / Paused** bar to toggle protection for all apps in one tap.

---

## Project Structure

```text
app-lock-without-tracking/
├── README.md
└── AppLock/
    ├── App.tsx                                      # Onboarding flow, PIN gate, & tab navigation
    ├── src/
    │   ├── native/AppLockBridge.ts                  # Typed bridge to native AppLockModule
    │   ├── components/AppConfigModal.tsx            # Per-app PIN & lock theme sheet
    │   └── screens/
    │       ├── WelcomeSplashScreen.tsx              # Animated splash screen
    │       ├── PermissionsScreen.tsx                # Plain-English permission checklist
    │       ├── PinGateScreen.tsx                    # PIN setup & verification keypad
    │       ├── AppsScreen.tsx                       # Searchable app list & master toggle
    │       ├── SettingsScreen.tsx                   # Protection toggles & PIN change
    │       └── LogoutScreen.tsx                     # PIN-gated Log Out/Reset & Uninstall
    └── android/app/src/
        ├── debug/AndroidManifest.xml                # INTERNET permission (debug only)
        └── main/
            ├── AndroidManifest.xml                  # AppLock permissions & AccessibilityService
            ├── res/xml/accessibility_service_config.xml
            └── java/com/applock/
                ├── AppLockStorage.kt                # Salted SHA-256 PINs & per-app config
                ├── LockOverlayManager.kt            # Instant native WindowManager overlay
                ├── AppLockAccessibilityService.kt   # Real-time foreground detection & screen-off relock
                ├── AppLockModule.kt                 # React Native native module
                ├── AppLockPackage.kt                # Native package registration
                └── MainApplication.kt
```

---

## Development Checks

Run TypeScript, ESLint, and Jest tests inside `AppLock/`:

```bash
npx tsc --noEmit
npm run lint
npm test
```
