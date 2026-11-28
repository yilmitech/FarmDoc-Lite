import { Schema } from "firebase/ai";

// One schema used for both on-device (responseConstraint) and cloud (responseSchema).
export const triageSchema = Schema.object({
  properties: {
    photoClear: Schema.boolean(),
    seen: Schema.string(),
    causes: Schema.array({
      items: Schema.object({
        properties: {
          name: Schema.string(),
          confidence: Schema.enumString({ enum: ["low", "medium", "high"] }),
          why: Schema.string(),
        },
      }),
    }),
    urgency: Schema.enumString({ enum: ["low", "moderate", "high", "emergency"] }),
    todayActions: Schema.array({ items: Schema.string() }),
    seeProfessional: Schema.string(),
  },
});
