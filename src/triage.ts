import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from "firebase/ai";
import { app } from "./firebase";
import { triageSchema } from "./schema";
import { applySafety, normalize } from "./safety";
import { LANG_NAMES } from "./i18n";
import type { Kind, Lang, PhotoData, Source, Spread, TriageOutput } from "./types";

const ai = getAI(app, { backend: new GoogleAIBackend() });

// The same JSON schema is applied to cloud and on-device inference.
function makeModel(mode: InferenceMode) {
  return getGenerativeModel(ai, {
    mode,
        inCloudParams: {
      model: "gemini-3.5-flash-lite",
      generationConfig: { responseMimeType: "application/json", responseSchema: triageSchema },
    },
    onDeviceParams: { promptOptions: { responseConstraint: triageSchema } },
  });
}

type HybridModel = ReturnType<typeof makeModel>;

// Prefer on-device, fall back to cloud automatically (default experience, English).
const hybridModel = makeModel(InferenceMode.PREFER_ON_DEVICE);
// Used when the phone/laptop is offline.
const deviceOnlyModel = makeModel(InferenceMode.ONLY_ON_DEVICE);
// Used for Hausa / Pidgin (on-device model only supports a few languages).
const cloudOnlyModel = makeModel(InferenceMode.ONLY_IN_CLOUD);

let deviceInitStarted = false;

// Must be called from a user gesture (a click). Safe to call repeatedly.
function startDeviceModel() {
  if (deviceInitStarted) return;
  deviceInitStarted = true;
  hybridModel.initializeDeviceModel().catch(() => {
    /* falls back to cloud */
  });
}

// Lets the user pre-download the on-device model for offline use (shows progress 0..1).
export async function prepareOffline(onProgress: (p: number) => void): Promise<void> {
  deviceInitStarted = true;
  await deviceOnlyModel.initializeDeviceModel(onProgress);
  hybridModel.initializeDeviceModel().catch(() => {});
}

export async function deviceStatus(): Promise<string> {
  try {
    const LM = (globalThis as unknown as { LanguageModel?: { availability: () => Promise<string> } })
      .LanguageModel;
    if (!LM) return "unsupported";
    return await LM.availability();
  } catch {
    return "unsupported";
  }
}

function buildPrompt(kind: Kind, lang: Lang, spread: Spread, note: string): string {
  const subject = kind === "crop" ? "a crop plant" : "poultry (chickens or other birds)";
  const spreadText = { few: "only a few", some: "some", most: "most or all" }[spread];
  return [
    "You are FarmDoc Lite, a first-aid triage helper for smallholder farmers in Nigeria.",
    `The photo should show ${subject}. Use the photo and the farmer's details below.`,
    "Rules:",
    "- Give first-aid triage, not a diagnosis. List up to 3 likely causes, most likely first, with honest confidence (low, medium or high).",
    "- If the photo is blurry, too dark, or does not show the right subject, set photoClear to false, say so in 'seen', and keep confidence low.",
    "- 'seen' is one short sentence describing what is visible.",
    "- todayActions: 3 to 5 short, practical, low-cost steps a farmer can do today.",
    "- NEVER give drug names, chemical names, doses or mixing amounts. Tell the farmer to ask a vet or extension officer for treatment.",
    "- urgency: low, moderate, high or emergency. Use emergency only for signs of fast-spreading or life-threatening problems.",
    "- seeProfessional: one sentence on when and who to see.",
    `- Write every text field in ${LANG_NAMES[lang]}, using short simple sentences. Keep enum values in English exactly as allowed.`,
    `Farmer says: how many affected: ${spreadText}.`,
    `Farmer's note: ${note.trim() || "none"}`,
  ].join("\n");
}

function parseJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  return JSON.parse(t);
}

interface RunOpts {
  photo: PhotoData;
  kind: Kind;
  lang: Lang;
  spread: Spread;
  note: string;
  online: boolean;
}

export async function runTriage(opts: RunOpts): Promise<TriageOutput> {
  const { photo, kind, lang, spread, note, online } = opts;

  let models: { model: HybridModel; cloud: boolean }[];
  if (lang !== "en") {
    if (!online) throw new Error("Hausa and Pidgin need internet. Switch to English for offline mode.");
    models = [{ model: cloudOnlyModel, cloud: true }];
  } else if (online) {
    startDeviceModel();
    models = [
      { model: hybridModel, cloud: false },
      { model: cloudOnlyModel, cloud: true },
    ];
  } else {
    models = [{ model: deviceOnlyModel, cloud: false }];
  }

  const prompt = buildPrompt(kind, lang, spread, note);
  const imagePart = { type: "inlineData", inlineData: { data: photo.data, mimeType: photo.mimeType } };

  let lastError: unknown = null;
  for (const { model, cloud } of models) {
    try {
      const res = await model.generateContent([prompt, imagePart as never]);
      const parsed = normalize(parseJson(res.response.text()));
      const { result, escalated, needsProfessional } = applySafety(parsed, { kind, spread, note });
      const reported = (res.response as unknown as { inferenceSource?: string }).inferenceSource;
      const source: Source = cloud ? "IN_CLOUD" : reported === "ON_DEVICE" ? "ON_DEVICE" : "IN_CLOUD";
      return { result, source, escalated, needsProfessional };
    } catch (e) {
      lastError = e;
    }
  }

  const msg = lastError instanceof Error ? lastError.message : String(lastError);
  if (!online) {
    throw new Error("Offline mode needs the on-device model. Tap \"Get offline model\" while online first. (" + msg + ")");
  }
  throw new Error(msg);
}
