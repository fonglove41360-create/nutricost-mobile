# NutriCost iPhone preparation (Windows)

## Current status

This repository still ships its existing PWA unchanged. The new Capacitor scaffold is **preparation only**; it is not a signed, installed, or tested iPhone app. No Apple account or paid service has been used.

## Build preparation on Windows

1. Install Node.js LTS and run `npm install`.
2. Run `npm run ios:prepare` to copy existing web assets to `www/`.
3. On a Mac with Xcode, run `npm run ios:add` and open the generated iOS project. iOS builds and App Intents cannot be compiled on Windows alone.

## Siri integration requirements

The current Siri Shortcut sends `#voice=<encoded Thai command>` to a website. It opens Safari and may use a different storage area from the installed PWA. **Do not point the current shortcut at a native shell and assume the command is delivered.** A future native App Intent / Shortcuts action must accept the command, hand it off to the app safely, and confirm whether the target database was updated. The action and native bridge are not implemented in this preparation stage.

## Preserve the real data

The existing PWA uses localStorage key `nutricost.v1`. Native WKWebView storage is separate. Before any migration, open the **installed PWA** on the iPhone, go to Settings > Backup, and export the JSON backup to Files. Verify the JSON exists. Keep the PWA installed and do not clear Safari/site data. The existing Import action **replaces all current data**, so never use it casually. Build a reviewed, explicit import workflow for native migration before switching to the native app. Do not silently seed/overwrite the native database from the browser.

## Acceptance checks before claiming completion

- Windows asset preparation succeeds; all scripts and icons load offline.
- iOS builds and installs through a legitimate Mac/Xcode or suitable build service.
- Native backup import is user-approved and validates all foods, lots, meals, and goals.
- Siri logs a meal into the **same** native data store, deducts stock once, and reports errors without duplicate entries.
- Real iPhone checks pass for cold start, offline use, relaunch, and preservation of existing data.

No paid Apple membership, cloud build, or signing service is authorized yet.
