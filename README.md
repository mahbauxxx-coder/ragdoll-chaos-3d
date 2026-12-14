# Ragdoll Chaos 3D

A mobile-friendly, non-graphic 3D physics playground built with Three.js + cannon-es.

## Build an APK locally
1. Install Node.js 20+ and Java 21.
2. `npm install`
3. `npx cap add android`
4. `npx cap sync android`
5. `cd android && ./gradlew assembleDebug`
6. APK: `android/app/build/outputs/apk/debug/app-debug.apk`

## Build with GitHub Actions
Push this folder to a GitHub repository. Open **Actions → Build Android APK**.
When the workflow finishes, download the `ragdoll-chaos-debug-apk` artifact.

The game uses stylized arcade effects only: no gore or realistic weapon simulation.
