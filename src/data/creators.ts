import type { Creator } from "./types";

// The two creators (spec 6.8). The owners write these texts: never invent a bio.
// A missing bio renders as a pending line; a missing avatar falls back to the Greystrom icon.
// Owner text, 2026-11-12 (verbatim; owner-approved).
export const foundersIntro =
  "Greystrom was founded by Alcatraz Js and B3hold, two developers with different areas of expertise who share a common vision for improving GTA V Enhanced.";

export const creators: Creator[] = [
  {
    name: "Alcatraz Js",
    // Owner 2026-11-12: both founders are co-founders.
    role: "Co-Founder, Lead Designer & Modding Architect",
    bio: [
      "Alcatraz Js specializes in graphical design, 3D modeling, game architecture, and technical infrastructure. He is responsible for designing the core structures, visual direction, and overall identity of Greystrom's mods.",
      "His modding experience dates back to 2011, and he has worked with modding teams across several gaming communities throughout the years.",
    ],
    experience: ["Grand Theft Auto: Vice City", "Grand Theft Auto: San Andreas", "Grand Theft Auto IV", "Grand Theft Auto V", "Arma 3", "Minecraft", "Counter-Strike", "FiveM"],
    avatar: undefined,
  },
  {
    name: "B3hold",
    // Owner text, updated 2026-11-12 (verbatim).
    role: "Co-Founder & Lead Developer",
    bio: [
      "B3hold is Greystrom's co-founder and lead programmer, responsible for developing the code, gameplay systems, and technical foundations behind the studio's modifications.",
      "His work focuses on gameplay logic, system integration, performance optimization, and compatibility with GTA V Enhanced. He contributes to Next Gen Traffic, turning complex ideas into functional in-game systems.",
      "Beyond game modding, B3hold has a strong interest in artificial intelligence, API development, and software engineering, applying these technologies to improve his development workflow.",
    ],
    avatar: undefined,
  },
];

/** A placeholder name ("Creator 1", "Creator 2"), not a real one. */
const isPlaceholder = (c: Creator) => !c.name.trim() || /^creator\s*\d*$/i.test(c.name.trim());

/** F1: the About creators block shows in production only once every creator has a real name.
 *  It comes back by itself when the owner fills in the names above; the review build always shows it. */
export const creatorsReady = creators.length > 0 && !creators.some(isPlaceholder);
