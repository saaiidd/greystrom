---
title: "NaturalVision Enhanced compatibility"
summary: "Run Next Gen Traffic together with NaturalVision Enhanced Next-Gen Graphics Update #3, and set the game limits NVE needs."
order: 2
draft: true
# F4: from git log on this file (first commit 551ed63; last content change be3aab8).
published: 2026-11-09
# 2026-11-11: round 2 B3 removed "(the latest version)" (text change).
updated: 2026-11-11
---

Want NaturalVision Enhanced's visuals together with Greystrom Next Gen Traffic? You get both, fully.

## Which NaturalVision Enhanced update does Next Gen Traffic support?

**NaturalVision Enhanced Next-Gen Graphics Update #3 only**. Older versions aren't supported: update NaturalVision first. When NaturalVision releases a new update, support for it comes in an update of our installer.

## How it works

- **Automatic:** if NVE is installed, the installer finds it and sets it up to run together with Next Gen Traffic. There is nothing to switch on: one click on **Install** does both. You get NVE's weather, lighting, roads and world, plus our vehicles, cutscene fixes and traffic.
- **Installed NVE later?** Open our app again and choose **Set up NaturalVision**.
- **Remove only the NVE part:** open the app and click **Turn off NaturalVision**.
- **Uninstalling** Next Gen Traffic puts your NVE setup back exactly the way it was.
- **Any other version** (older or newer): the installer says your NaturalVision version isn't supported, and Install waits until you update NaturalVision to Next-Gen Graphics Update #3 (or remove it).
- When the game starts, NVE shows a short notice that says **"OpenRPF found"**. Click **OK** and play.

## Game limit settings for NVE

With NaturalVision Enhanced, two of the limit tools need higher values, or **the game can crash while loading**:

| File | Setting | Value |
|---|---|---|
| `ModkitLimitAdjusterEnhanced.ini` | `MODKITARRAY_SIZE` | **32768** |
| `PackfileLimitAdjusterEnhanced.ini` | `PACKFILEARRAY_SIZE` | **24000** |

**The easy way:** during install, choose **Use suggested** on the limit rows. The installer sets these values for you.

**If you keep your own values,** the installer warns you but doesn't change them. To change them yourself:

1. Close GTA V.
2. Open your GTA V Enhanced folder, the one with `GTA5_Enhanced.exe`.
3. Open `ModkitLimitAdjusterEnhanced.ini` with Notepad, set `MODKITARRAY_SIZE = 32768`, and save.
4. Open `PackfileLimitAdjusterEnhanced.ini` with Notepad, set `PACKFILEARRAY_SIZE = 24000`, and save.

See the [installation guide](/guides/next-gen-traffic/install/) for every step.
