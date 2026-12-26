---
title: "How to install Next Gen Traffic for GTA V Enhanced"
summary: "Install Greystrom Next Gen Traffic step by step, from extracting the download to starting the game."
order: 1
draft: true
# DRAFT (U2): search description, lengthened with facts from the guide; the card keeps `summary`.
description: "Install Greystrom Next Gen Traffic for GTA V Enhanced step by step, from extracting the download to starting the game. It takes about 8–10 minutes."
# F4: from git log on this file (first commit 551ed63; last content change be3aab8).
published: 2026-11-09
# 2026-11-11: round 2 B3 ("the latest version" removed) and B4 (the troubleshooting guide's new name in its link).
updated: 2026-12-26
---

The installer does most of the work: it checks your game, backs up everything it replaces and can undo an interrupted install. Installing takes about 8–10 minutes, plus about 2 minutes with NaturalVision Enhanced.

> Some of the mod's own files still use its former name, Ikigai, and the installer keeps its data in an `IkigaiEnhanced` folder in your GTA V folder. That's expected.

## Step 1: Before you start

1. **[Download the mod](/mods/next-gen-traffic/#download)** from Google Drive (one 3.2 GB zip). Google says it's too large to scan for viruses: click **Download anyway**.
2. **Close GTA V and the Rockstar Games Launcher.**
3. **Extract the whole download** to a folder, for example your Desktop. Don't run the installer from inside the zip.
4. Keep the **`data`** folder next to **`GreystromNextGenTraffic.exe`**. The installer needs both.

> **Using NaturalVision Enhanced?** Make sure it's **Next-Gen Graphics Update #3**. Install NVE first, following its own guide, then run our installer. It sets up both together.

## Step 2: Start the installer

1. Double-click **`GreystromNextGenTraffic.exe`**.
2. If Windows shows **"Windows protected your PC"**, click **More info**, then **Run anyway**. The installer isn't code-signed yet.
3. The installer finds GTA V Enhanced by itself (Steam, Epic Games Store or Rockstar Games Launcher). If it can't, click **Browse…** and pick your GTA V folder, the one with `GTA5_Enhanced.exe`.

## Step 3: Read the checks

The main page checks your game before anything is changed:

- **Game found.**
- **Game version supported** (1.0.1158).
- **Required tools:** found, or **will be installed**. These are Script Hook V, an ASI loader, OpenRPF, Script Hook V .NET and the three limit tools. They are only added if you don't have them; your own copies are never replaced.
- **Free space:** how much the install needs, and how much you have.

You may also see:

- **"An earlier copy … will be backed up and replaced."** This is normal when updating.
- **"Some game files were changed by another mod. They will be backed up and replaced."** Your files are kept, and uninstalling puts them back.
- **Limit suggestions:** "we suggest X (yours: Y)". Choose **Use suggested** (recommended) or **Keep mine**. With NVE, lower values can crash the game while loading: see the [NaturalVision Enhanced guide](/guides/next-gen-traffic/nve-compatibility/).
- **"Another mod loader was found."** This is a notice only; it doesn't stop the install.

## Step 4: NaturalVision Enhanced (only if you have it)

Supported: **NaturalVision Enhanced Next-Gen Graphics Update #3** only.

- **Update #3 found:** the installer says NaturalVision Enhanced was found and will be set up to run together with Next Gen Traffic. Nothing to choose: **Install** does both.
- **Any other NVE version** (older or newer): the installer says this version isn't supported. Install stays blocked until you update NaturalVision to Next-Gen Graphics Update #3, or remove it.
- **NVE with missing files:** the installer says it's incomplete. Reinstall NVE, then open our installer again.

## Step 5: Install

1. Click **Install**.
2. It takes about **8–10 minutes**, and about 2 minutes more with NVE.
3. Keep the window open and GTA V closed until it's finished. **Cancel** only works while it's still preparing, and it asks you first.
4. When you see that Next Gen Traffic is installed, start the game.

> **With NVE:** at every game start NVE shows "OpenRPF found…". Click **OK** and play.

## After installing

- **Keep the folder (or zip) you downloaded.** You need it later to uninstall, repair, or set up or turn off NaturalVision. If you delete it, download the same version again: the app finds your install and opens as before.
- **Don't delete the `IkigaiEnhanced` folder in your GTA V folder.** That's where the installer remembers your install and keeps your original files, so it can put them back when you uninstall.
- **After a GTA V update:** open the app again. If the update isn't supported yet, it pauses the mod until a compatible version is out.
- **Repair:** if the app says some files were changed by another program, click **Repair**. It puts our part back, and your other mods' changes stay.
- **Uninstall:** puts back the original files it backed up, with NVE back the way you installed it.
- **Restore original game files:** puts back Rockstar's original game files.

## Does the installer back up replaced files?

Yes. The installer backs up every file it replaces and keeps your original files in the `IkigaiEnhanced` folder, so uninstalling puts those original files back.

Something not working? See [Next Gen Traffic troubleshooting](/guides/next-gen-traffic/troubleshooting/).
