# FarmDoc Lite

First-aid triage for Nigerian farmers. Snap a photo of a sick crop or bird, get likely causes,
what to do today, an urgency level, and when to see a vet or extension officer.

Built for the **#BuildHybridAI 2026** hackathon with **Firebase AI Logic** (hybrid on-device + cloud inference).

> FarmDoc Lite is first-aid guidance, not a diagnosis. It never gives drug names or doses.

## How hybrid inference is used
- **English, online:** `PREFER_ON_DEVICE` (Chrome's built-in Gemini Nano) with automatic cloud fallback.
- **English, offline:** `ONLY_ON_DEVICE` after the user taps "Get offline model" once.
- **Hausa / Pidgin:** `ONLY_IN_CLOUD` (the on-device model only supports a few languages).
- Every result shows whether it ran **on-device** or **in the cloud**.
- One JSON schema drives both on-device (`responseConstraint`) and cloud (`responseSchema`) output.

## Safety layer (deterministic, in code)
- Urgency can be raised (never lowered) by rules: poultry red-flag words in the note, or "most affected".
- Any step that looks like a dose or a named drug/chemical is replaced with "ask a vet".
- Unclear photo, low confidence, or high urgency always shows a "see a vet / extension officer" banner.

## Setup
```bash
npm install
cp .env.example .env.local   # fill in values from Firebase console > View SDK, and your reCAPTCHA key ID
npm run dev
```
1. Open the localhost URL in **desktop Chrome 139+**.
2. Copy the `AppCheck debug token` from the console and add it in Firebase console > App Check > Apps > Manage debug tokens.
3. For on-device AI, enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome.

## Deploy
```bash
npm install -g firebase-tools
firebase login
firebase init hosting     # public dir: dist, single-page app: yes
npm run build
firebase deploy
```

## Stack
React + Vite + TypeScript, Firebase AI Logic (Gemini Developer API), Firebase App Check (Fraud Defense / reCAPTCHA Enterprise), Firebase Hosting.

## License
MIT
