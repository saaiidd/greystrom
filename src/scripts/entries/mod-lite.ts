// P3 (2026-11-11): the mod page script for mods that are not released yet. Same boot order as
// mod.ts minus the gallery, lightbox, before/after and trailer/download features: those pages have none of their
// elements, so those inits returned at their first check and did nothing. Released mods keep mod.ts unchanged.
// Keep this list in the same order as mod.ts.
import { boot } from "./common";
import { initInner } from "./inner";
import { init as hero } from "../features/mod-hero";

boot([initInner, hero]);
