import type { Lang } from "./types";

// Only the fixed safety text is translated here. The AI writes the rest in the chosen language.
// NOTE: have a native Hausa / Pidgin speaker review these before real-world use.
export const STRINGS: Record<
  Lang,
  { disclaimer: string; seeVetPoultry: string; seeExtensionCrop: string; escalated: string }
> = {
  en: {
    disclaimer: "This is first-aid guidance, not a diagnosis.",
    seeVetPoultry: "Please contact a vet or your state veterinary office as soon as you can.",
    seeExtensionCrop: "Please show this problem to an extension officer or agro-dealer.",
    escalated: "Urgency was raised by FarmDoc safety rules.",
  },
  ha: {
    disclaimer: "Wannan taimakon farko ne, ba cikakken bincike ba.",
    seeVetPoultry: "Don Allah ka tuntubi likitan dabbobi da wuri.",
    seeExtensionCrop: "Don Allah ka nuna wannan matsalar ga jami'in noma ko mai sayar da kayan noma.",
    escalated: "Dokokin tsaro na FarmDoc sun ƙara muhimmancin lamarin.",
  },
  pcm: {
    disclaimer: "Dis na first-aid advice, e no be full diagnosis.",
    seeVetPoultry: "Abeg go see vet or your state vet office quick quick.",
    seeExtensionCrop: "Abeg show dis problem to extension officer or agro-dealer.",
    escalated: "FarmDoc safety rules don raise how serious dis one be.",
  },
};

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  ha: "Hausa",
  pcm: "Nigerian Pidgin English",
};
