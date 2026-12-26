---
# DRAFT (round 2, B4): was "If something goes wrong".
title: "Next Gen Traffic troubleshooting"
summary: "What to do if the install is interrupted, the game updates, or another mod changes our files."
order: 3
draft: true
# DRAFT (U2): search description, lengthened with facts from the guide; the card keeps `summary`.
description: "What to do if the Next Gen Traffic install is interrupted, GTA V updates, another program changes our files, or the game crashes while loading with NVE."
# F4: from git log on this file (first commit 551ed63; last content change 2135f63).
published: 2026-11-09
# 2026-11-11: round 2 B4 renamed the guide (text change).
updated: 2026-12-26
---

## The install was interrupted

If the install stops halfway, for example after a crash or a power cut, just open the app again. It undoes the unfinished step first, before anything else.

## GTA V updated

Open the app again. If the new game version isn't supported yet, the app pauses the mod until a compatible version is out. Your game keeps working without it in the meantime.

## Another program changed our files

If the app says some files were changed by another program, click **Repair**. It puts our part back, and your other mods' changes stay.

## The game crashes while loading with NaturalVision Enhanced

Check the game limit values. With NVE, `MODKITARRAY_SIZE` must be **32768** and `PACKFILEARRAY_SIZE` must be **24000**. See [Game limit settings for NVE](/guides/next-gen-traffic/nve-compatibility/#game-limit-settings-for-nve).

## You deleted the download folder

Download the same version again from the [mod page](/mods/next-gen-traffic/#download). The app finds your install and opens as before.
