import type { Cause, Confidence, Kind, Spread, TriageResult, Urgency } from "./types";

const ORDER: Urgency[] = ["low", "moderate", "high", "emergency"];
const rank = (u: Urgency) => ORDER.indexOf(u);
const maxUrgency = (a: Urgency, b: Urgency): Urgency => (rank(a) >= rank(b) ? a : b);

// Block anything that looks like a dose or a specific drug/chemical instruction.
const DOSE =
  /\b\d+(?:[.,]\d+)?\s?(?:mg|ml|g|kg|cc|tablets?|tabs?|capsules?|drops?|litres?|liters?|spoons?|teaspoons?|tablespoons?)\b|\bdos(?:e|es|age)\b/i;
const DRUG =
  /\b(?:antibiotics?|oxytetracycline|tylosin|enrofloxacin|amoxicillin|ivermectin|pesticides?|insecticides?|fungicides?|herbicides?)\b/i;
const REFER_TEXT = "Ask a vet or extension officer for the right treatment and amount.";

// Poultry warning signs that should never be treated as low urgency.
const POULTRY_EMERGENCY =
  /sudden(?:ly)?\s+(?:death|deaths|died|dying)|many\s+(?:birds\s+)?(?:dead|dying|died)|dying\s+fast|lots?\s+of\s+(?:birds\s+)?(?:dead|dying)|all\s+(?:the\s+)?birds/i;
const POULTRY_HIGH =
  /bloody|blood\s+in|gasping|twisted\s+neck|swollen\s+head|green\s+(?:diarrhoea|diarrhea|droppings)|paralys|cannot\s+stand|can't\s+stand|tremb/i;

function asUrgency(v: unknown): Urgency {
  return ORDER.includes(v as Urgency) ? (v as Urgency) : "moderate";
}
function asConfidence(v: unknown): Confidence {
  return v === "low" || v === "medium" || v === "high" ? v : "low";
}

// Turns whatever the model returned into a safe, fully-populated result.
export function normalize(raw: unknown): TriageResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  const causesRaw = Array.isArray(r.causes) ? r.causes : [];
  const causes: Cause[] = causesRaw.slice(0, 3).map((c) => {
    const o = (c ?? {}) as Record<string, unknown>;
    return {
      name: String(o.name ?? "Unknown"),
      confidence: asConfidence(o.confidence),
      why: String(o.why ?? ""),
    };
  });
  const actions = Array.isArray(r.todayActions) ? r.todayActions.map((a) => String(a)) : [];
  return {
    photoClear: r.photoClear !== false,
    seen: String(r.seen ?? ""),
    causes,
    urgency: asUrgency(r.urgency),
    todayActions: actions,
    seeProfessional: String(r.seeProfessional ?? ""),
  };
}

export function sanitizeActions(actions: string[]): string[] {
  const cleaned = actions.map((a) => (DOSE.test(a) || DRUG.test(a) ? REFER_TEXT : a.trim())).filter(Boolean);
  return Array.from(new Set(cleaned)).slice(0, 6);
}

interface Ctx {
  kind: Kind;
  spread: Spread;
  note: string;
}

// Deterministic safety layer. The AI explains; these rules decide how cautious to be.
export function applySafety(model: TriageResult, ctx: Ctx) {
  let urgency = model.urgency;

  if (ctx.kind === "poultry") {
    if (POULTRY_EMERGENCY.test(ctx.note)) urgency = maxUrgency(urgency, "emergency");
    if (POULTRY_HIGH.test(ctx.note)) urgency = maxUrgency(urgency, "high");
    if (ctx.spread === "most") urgency = maxUrgency(urgency, "high");
  } else if (ctx.spread === "most") {
    urgency = maxUrgency(urgency, "moderate");
  }

  const allLowConfidence = model.causes.length === 0 || model.causes.every((c) => c.confidence === "low");
  const needsProfessional =
    rank(urgency) >= rank("high") ||
    !model.photoClear ||
    allLowConfidence ||
    ctx.spread === "most";

  const result: TriageResult = {
    ...model,
    urgency,
    todayActions: sanitizeActions(model.todayActions),
  };

  return { result, escalated: rank(urgency) > rank(model.urgency), needsProfessional };
}
