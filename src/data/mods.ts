import { download } from "./download";
import type { Img, Mod, ModStatus } from "./types";
import { shot } from "../lib/media";

// Owner media (supplied 2026-11-09): sources in assets-src/, exports in public/media/.
export const ngtHero: Img = {
  src: "/media/ngt/hero.jpg", width: 1920, height: 1080, variants: [1280, 1920, 2560], thumbs: [640, 960], focus: "50% 72%",
  alt: "A red coupe parked on a rooftop above the Los Santos skyline at sunset, in Greystrom Next Gen Traffic",
};

// Owner screenshots (2026-11-10), originals in assets-src/ngt/, exported by tools/media/export-shots.mjs.
const s = (name: string, alt: string, focus?: string) => shot("ngt", name, alt, focus);
export const ngtShots = {
  riataTrail: s("riata-trail", "A black off-road SUV with RIATA across its grille on a dirt trail in the hills at golden hour"),
  pickupRoute68: s("pickup-route68", "A lowered grey Vapid pickup parked by the old fuel pumps of the Route 68 gas station, in Greystrom Next Gen Traffic"),
  emissaryDusk: s("emissary-dusk", "Traffic outside The Emissary hotel in downtown Los Santos at dusk, led by a black SUV with its lights on"),
  desertSuv: s("desert-suv", "A white SUV in tall desert grass under a clear blue sky"),
  vinewoodTraffic: s("vinewood-traffic", "Evening traffic on a Los Santos boulevard, seen from behind a black hypercar with its tail lights on"),
  goldCoupe: s("gold-coupe", "A gold coupe with chrome wire wheels parked on a sunny street in south Los Santos"),
  valetHypercar: s("valet-hypercar", "A matte black hypercar at a hotel valet stand"),
  tampaGrove: s("tampa-grove", "A purple Declasse Tampa parked by a graffiti-covered garage on a sunny street"),
  grottiDriveway: s("grotti-driveway", "A red Grotti sports car on a driveway in dappled afternoon sunlight"),
  // Focus on the left edge (owner 2026-11-12): the front car sits at the picture's left edge; cards and the page hero crop
  // the sides, so the crop is anchored left to keep that car whole.
  underpassNight: s("underpass-night", "A line of modern cars under a lit concrete overpass at night", "0% 55%"),
  convertibleLittleSeoul: s("convertible-little-seoul", "A red convertible muscle car parked outside a 24/7 supermarket and KO Casuals in Little Seoul, in warm evening light"),
  neonSuvRain: s("neon-suv-rain", "A dark SUV with its headlights on in the rain at night, neon signs reflecting on its paint"),
  boxtruckAlley: s("boxtruck-alley", "A white 24/7 supermarket box truck in a graffiti-covered alley"),
  greenSedanAbove: s("green-sedan-above", "A green sedan seen from above in hard afternoon sun and shade"),
  moonlitSuvHill: s("moonlit-suv-hill", "An SUV on a hilltop at night under the moon, its headlights on, city lights in the distance"),
  weazelHeliRooftop: s("weazel-heli-rooftop", "A Weazel News helicopter on a rooftop helipad with the downtown Los Santos skyline behind it"),
  loggingTruckForest: s("logging-truck-forest", "A white semi truck with a trailer of logs at a lumber yard in the pine forest"),
  jesterHoodOpen: s("jester-hood-open", "A red Dinka Jester with its hood open, showing the engine, on a rooftop car park at sunset, in Greystrom Next Gen Traffic"),
};

// The Greystrom mods (spec 1, 6.3). Names follow "Greystrom + description" and come only from here.
// NGT copy is DRAFTED from the release README and awaits owner approval (draft: true).
// Owner media is not supplied yet: keyImage / compare / gallery stay empty and render as pending panels.

const ngt: Mod = {
  slug: "next-gen-traffic",
  name: "Greystrom Next Gen Traffic",
  shortName: "Next Gen Traffic",
  platform: "PC",
  status: "released",
  oneLiner: "232 modern, lore-friendly vehicles for GTA V Enhanced Story Mode, with story missions and cutscenes re-fitted to them.",
  formerly: "Ikigai Next Gen Traffic",
  aliases: ["Ikigai Next-Gen Traffic", "Next-Gen Traffic", "Next Gen Traffic", "NGT"],
  seoTitle: "Next Gen Traffic: GTA V Enhanced Vehicle Replacement Mod",
  // DRAFT (round 2, B7: owner "it is indeed gta 6 inspired"; GTA VI always next to "for GTA V Enhanced").
  seoDescription: "GTA VI-inspired vehicle replacement for GTA V Enhanced (GTA 5 Enhanced) Story Mode: 232 modern, lore-friendly vehicles, missions and cutscenes re-fitted.",
  // DRAFT D19 (owner 2026-11-11): experience-first lead; the facts (232, types, missions) live once, in the answer passage below.
  overview: [
    "Every car, truck, bike, helicopter and plane you pass in Los Santos, rebuilt with a GTA VI-inspired look.",
    "And the story keeps up: when a mission puts you in a car, it's the new one, and it fits the scene.",
  ],
  // DRAFT (GEO answer passage), from the release README.
  answer: {
    question: "What is Greystrom Next Gen Traffic?",
    // Three short paragraphs (owner, 2026-11-11: one 150-word block was too dense). The first is the lead: the
    // self-contained definition AI search quotes. Paragraphs are separated by a blank line.
    // DRAFT (round 2, B7): "GTA VI-inspired" added to the first sentence, beside "for GTA V Enhanced".
    text: "Greystrom Next Gen Traffic is a GTA VI-inspired Story Mode vehicle overhaul for GTA V Enhanced (version 1.0.1158), made by Greystrom, the studio formerly called Ikigai.\n\nIt replaces 232 vehicles with modern, lore-friendly ones built on GTA's own makes, such as Bravado, Vapid, Declasse and Albany: 134 cars, 42 commercial vehicles, trucks, vans and military vehicles, 19 motorbikes and quads, 17 police and emergency vehicles, 12 helicopters and 8 planes. Unlike most vehicle replacement mods, it also re-fits story missions and cutscenes, so characters sit in the new seats and mission cars sit at the correct height.\n\nA one-click installer checks your game, backs up every file it replaces and supports NaturalVision Enhanced (NVE) Next-Gen Graphics Update #3. Next Gen Traffic works with existing saves and is free to download.",
  },
  featureList: [
    "232 Story Mode vehicles replaced with modern, lore-friendly vehicles",
    "Sound, handling, tuning parts, colours, lights and sirens matched to each new vehicle",
    "Interiors, dashboards, working gauges and first-person views for the new cabins",
    "Story cutscenes and missions re-fitted to the new vehicles",
    "Driverless robotaxis",
    "One-click installer with game checks, backups and a clean uninstall",
    "NaturalVision Enhanced Next-Gen Graphics Update #3 support",
  ],
  // Owner 2026-11-12: the key image is a real traffic shot ("cars under the overpass"), everywhere it represents the
  // mod (cards, Mods menu, page hero, home Featured card, share preview). ngtHero stays exported but unused.
  keyImage: ngtShots.underpassNight,
  // Owner 2026-11-12: the page hero uses the brighter Emissary dusk traffic shot (the overpass shot was too dark behind
  // the title). Framed so the cars sit centre-right, clear of the title on the left, and the road shows below them.
  heroImage: { ...ngtShots.emissaryDusk, focus: "62% 72%" },
  // DRAFT (F2, 2026-11-11): the stats are the first place "NVE" appears, so the name is spelled out here. Measured:
  // only this wording keeps the stats row at its approved height at every width; the supported update
  // (Next-Gen Graphics Update #3) is stated in the answer, the requirements and the FAQ below.
  stats: ["232 vehicles", "Story Mode", "GTA V Enhanced", "NaturalVision Enhanced (NVE) compatible"],
  homeFeatures: [
    "232 vehicles replaced, with their own sound, handling, tuning parts and interiors",
    "Missions and cutscenes re-fitted to the new vehicles",
    "Lore-friendly: built to look like GTA, not a car showroom",
  ],
  features: [
    {
      title: "What we changed",
      body: [
        "The new vehicles are a mix of modern vanilla vehicles, Rockstar's own newer models, and vehicles made by the community. Each one is set up as a complete vehicle, not just a new shape.",
      ],
      list: [
        "Sound and handling matched to the new model",
        "Tuning parts that fit the new bodies at Los Santos Customs, each with a readable name",
        "Colours and liveries, with one dedicated colour palette across all traffic",
        "Lights and sirens from the new models, with matching emergency light patterns",
        "Interiors, dashboards, working gauges and first-person views that follow the new cabins",
      ],
      image: ngtShots.jesterHoodOpen,
    },
    {
      title: "The vehicles: 232 replaced",
      body: [
        "Cars, commercial vehicles, trucks, vans and military vehicles, motorbikes and quads, police and emergency vehicles, helicopters and planes. The new vehicles appear where the originals would, with the same class, rarity and areas, and police, ambulances and fire trucks respond and chase as normal.",
      ],
      table: {
        head: ["Vehicle type", "Replaced"],
        rows: [["Cars", "134"], ["Commercial vehicles, trucks, vans and military", "42"], ["Motorbikes and quads", "19"], ["Police and emergency vehicles", "17"], ["Helicopters", "12"], ["Planes", "8"]],
        total: ["Total", "232"],
      },
    },
    {
      // DRAFT (round 2, B6, owner-approved merge): the one problem -> fix explanation. The "why" comes from the old
      // feature 05 (its first paragraph repeated this block and was dropped); then what is fixed, in cutscenes and missions.
      title: "Story missions and cutscenes, re-fitted to the new vehicles",
      body: [
        "Every story scene was built around the original vehicle: its size, seats, doors, height and shape. Swap in a different vehicle and the scene still plays as if the old one were there.",
        "Characters float above seats or sit through the dashboard, hands rest on air, props sink into the hood, and doors open where there is no door. Next Gen Traffic is built to fix this, so the story plays the way Rockstar intended, with better vehicles.",
        "In cutscenes, cars sit on their wheels at the right height, characters sit in the new seats, and hands and props rest on the new bodywork. Doors and moving parts animate on the new bodies.",
        "In missions, cars that missions place or park sit at the correct height for their new body, and scripted chases and drives follow their routes. The Next Gen Traffic engine keeps this working in the background while you play.",
      ],
    },
    {
      title: "Lore-friendly by design: GTA's own makes, not real-world brands",
      // DRAFT (round 2, B7): leads with the GTA VI-inspired look (owner: "it is indeed gta 6 inspired").
      body: [
        "Next Gen Traffic gives GTA V Enhanced a GTA VI-inspired look, built on GTA's own makes like Bravado, Vapid, Declasse and Albany, with no real-world badges.",
        "Most traffic overhauls fill the streets with real-world cars and real badges. That can look impressive, but it stops looking like GTA. Next Gen Traffic keeps a modern, next-generation look that still feels unmistakably like Grand Theft Auto.",
      ],
      image: ngtShots.pickupRoute68,
    },
    {
      // DRAFT (round 2, B6): an EVIDENCE block. It stays hidden (block, number and text) until real media exists:
      // the owner's before/after pairs (A3) or a mission clip go into `evidence`. Never stand-ins.
      title: "See it in the story",
      body: ["Story scenes with the original vehicle and with Next Gen Traffic, side by side."],
      evidence: { compare: [] },
    },
  ],
  compare: [],
  // Owner screenshots 2026-11-10 (16). Layout to be decided by the owner once all images exist; the 4 before/after
  // pairs join this list in the lightbox. The Vapid pickup is the "Lore-friendly" feature image. 16 shots = 4 full rows of 4 (owner added the underpass, 2026-11-11).
  gallery: [
    ngtShots.riataTrail, ngtShots.convertibleLittleSeoul, ngtShots.weazelHeliRooftop, ngtShots.emissaryDusk,
    ngtShots.boxtruckAlley, ngtShots.desertSuv, ngtShots.vinewoodTraffic, ngtShots.loggingTruckForest,
    ngtShots.greenSedanAbove, ngtShots.goldCoupe, ngtShots.neonSuvRain, ngtShots.valetHypercar,
    ngtShots.tampaGrove, ngtShots.grottiDriveway, ngtShots.underpassNight, ngtShots.moonlitSuvHill,
  ],
  requirements: [
    { label: "Game", value: "GTA V Enhanced 1.0.1158", note: "The installer checks your version and won't install on one it hasn't been tested with." },
    { label: "Mode", value: "Story Mode only", note: "Do not use in GTA Online." },
    { label: "Store", value: "Tested on Steam", note: "Epic Games Store and Rockstar Games Launcher copies are checked against a tested version first." },
    // DRAFT (F2, 2026-11-11): one plain line saying what the script tools are, before naming them.
    { label: "Script tools", value: "Included", note: "The standard loaders that let Story Mode mods run: Script Hook V, an ASI loader, OpenRPF, Script Hook V .NET and the limit tools. The installer adds only the ones you're missing." },
    // L3: the requirement's own name links to the NaturalVision Enhanced guide.
    { label: "NaturalVision Enhanced", value: "Next-Gen Graphics Update #3 only", note: "Optional. Older or newer NVE versions aren't supported.", links: [{ text: "NaturalVision Enhanced", href: "/guides/next-gen-traffic/nve-compatibility/" }] },
  ],
  versions: [
    {
      version: "1.0",
      date: undefined,
      notes: [
        "232 Story Mode vehicles replaced, with sound, handling, tuning parts, colours, lights and interiors",
        "Cutscenes and missions re-fitted to the new vehicles",
        "The Next Gen Traffic engine for mission vehicle placement",
        "Driverless robotaxis",
        "One-click installer with game checks, backups and a clean uninstall",
        "NaturalVision Enhanced support (Next-Gen Graphics Update #3)",
      ],
    },
  ],
  install: [
    "Download the zip from Google Drive (3.2 GB). Google says it's too large to scan for viruses: click Download anyway, then extract the whole zip.",
    "Close GTA V, then run the installer and read its checks.",
    "Click Install, wait for it to finish, then start the game.",
  ],
  installGuide: "/guides/next-gen-traffic/install/",
  faq: [
    { q: "Does Greystrom Next Gen Traffic replace vehicles or add more traffic?", a: "It replaces them. Greystrom Next Gen Traffic is a vehicle replacement mod: it replaces 232 existing Story Mode vehicles in GTA V Enhanced (GTA 5 Enhanced) with modern, lore-friendly ones, and the new vehicles appear where the originals would, with the same class, rarity and areas." },
    { q: "Is Greystrom Next Gen Traffic a single-player mod?", a: "Yes. Greystrom Next Gen Traffic is a single-player mod for GTA V Enhanced Story Mode. It is not for GTA Online." },
    { q: "Is Greystrom Next Gen Traffic for GTA Online, the Legacy edition or consoles?", a: "No. Greystrom Next Gen Traffic is for GTA V Enhanced (GTA 5 Enhanced) on PC, game version 1.0.1158, in Story Mode only. It is not for GTA Online, the older Legacy PC edition or consoles, and must not be used in GTA Online." },
    { q: "Which GTA V version does Greystrom Next Gen Traffic need?", a: "Greystrom Next Gen Traffic needs GTA V Enhanced, game version 1.0.1158. The installer checks the game version and won't install on one it hasn't been tested with. After a game update, the app pauses the mod until a compatible version is out." },
    { q: "Does Greystrom Next Gen Traffic work with existing saves?", a: "Yes. Greystrom Next Gen Traffic works with existing GTA V Story Mode saves and with new games." },
    { q: "Is Greystrom Next Gen Traffic compatible with NaturalVision Enhanced?", a: "Yes. Greystrom Next Gen Traffic supports NaturalVision Enhanced Next-Gen Graphics Update #3, and only that version. The installer finds NaturalVision Enhanced and sets both up together; older versions must be updated first.", links: [{ text: "NaturalVision Enhanced", href: "/guides/next-gen-traffic/nve-compatibility/" }] },
    { q: "How does Greystrom Next Gen Traffic handle story missions and cutscenes?", a: "Greystrom Next Gen Traffic re-fits story missions and cutscenes to the new vehicles. In cutscenes, cars sit on their wheels at the right height, characters sit in the new seats, and hands and props rest on the new bodywork. In missions, cars that missions place or park sit at the correct height for their new body, and scripted chases and drives follow their routes." },
    { q: "Does Greystrom Next Gen Traffic use real-world car brands?", a: "No. Greystrom Next Gen Traffic uses lore-friendly vehicles with GTA's own makes, such as Bravado, Vapid, Declasse and Albany, so Los Santos still looks like Grand Theft Auto." },
    { q: "Can Greystrom Next Gen Traffic be uninstalled?", a: "Yes. Uninstalling Greystrom Next Gen Traffic puts back the original files it backed up, with any NaturalVision Enhanced setup restored. Keep the downloaded folder: the app needs it to uninstall or repair.", links: [{ text: "uninstall or repair", href: "/guides/next-gen-traffic/troubleshooting/" }] },
    { q: "How do I get Greystrom Next Gen Traffic?", a: "Greystrom Next Gen Traffic is a free download from Google Drive, linked on this page. It is one 3.2 GB zip: extract all of it, close GTA V, then run the installer." },
  ],
  download,
  devlogTag: "ngt",
  plannedText: [],
  draft: true,
  // F4: git log on this entry, last visible content change: 2026-11-11 (fd4d70d answer passage split; F2 the same day).
  // The date follows changes to the page's own text, not added links (L3).
  updated: "2026-12-26",
};

// Owner 2026-12-26: only Next Gen Traffic is on the site. With one mod here, the Mods menu, the Home grid, /mods/ and the breadcrumbs collapse to a direct link;
// adding a second mod to this list brings them back.
export const mods: Mod[] = [ngt];
export const singleMod: Mod | undefined = mods.length === 1 ? mods[0] : undefined;

export const modBySlug = (slug: string) => mods.find((m) => m.slug === slug);
export const modByTag = (tag: string) => mods.find((m) => m.devlogTag === tag);

export const statusLabel: Record<ModStatus, string> = {
  released: "Released",
  "in-development": "In development",
  planned: "Planned",
};

/** Badge text, e.g. "RELEASED · v1.0" (version from the latest version-history entry). */
export function badgeText(m: Mod) {
  if (m.status === "released" && m.versions[0]) return `${statusLabel.released} · v${m.versions[0].version}`;
  return statusLabel[m.status];
}

export const featuredMod = ngt;
