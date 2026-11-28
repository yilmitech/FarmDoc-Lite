export type Kind = "crop" | "poultry";
export type Lang = "en" | "ha" | "pcm";
export type Spread = "few" | "some" | "most";
export type Urgency = "low" | "moderate" | "high" | "emergency";
export type Confidence = "low" | "medium" | "high";
export type Source = "ON_DEVICE" | "IN_CLOUD";

export interface Cause {
  name: string;
  confidence: Confidence;
  why: string;
}

export interface TriageResult {
  photoClear: boolean;
  seen: string;
  causes: Cause[];
  urgency: Urgency;
  todayActions: string[];
  seeProfessional: string;
}

export interface TriageOutput {
  result: TriageResult;
  source: Source;
  escalated: boolean;
  needsProfessional: boolean;
}

export interface PhotoData {
  data: string; // base64, no prefix
  mimeType: string;
  previewUrl: string;
}
