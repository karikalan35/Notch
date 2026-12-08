# Aether

A notch for your Windows desktop. It sits at the top of your screen, opens when you hover it, and holds media controls, clipboard history, reminders with a calendar, a file shelf, system controls and your app shortcuts. Make it yours in Settings.

## Install
**Option 1, the installer (recommended).** Run `Aether-Setup-1.0.2.exe`, choose a folder, finish. It adds a Start menu entry and a desktop shortcut and starts Aether. Windows may show a blue "Windows protected your PC" box because the installer is not code-signed: click **More info**, then **Run anyway**.

**Option 2, no install.** Unzip `Aether-1.0.0-win.zip` anywhere and run `Aether.exe`.

**Build the installer yourself** (on Windows, with Node.js LTS from nodejs.org):
1. Open a terminal in this folder.
2. `npm install`
3. `npm run dist`
4. Your installer is in the `release` folder.
To just try it without installing: `npm start`.

## Using it
- The closed notch shows the day, time and battery. While something plays it widens to show the cover (or a music symbol), the title and audio bars. The battery uses your accent colour, with a small bolt while charging, and turns red only when it is nearly empty.
- Hover the notch to open it. Click the pin to keep it above all other windows. The eye hides it; `Ctrl + Alt + N` or the tray icon brings it back.
- The gear opens **Settings**. So does right-clicking the tray icon, then **Settings...**
- Quit from the tray icon: right-click, **Quit Aether**.
- **See-through mode:** hold **Ctrl** and move the mouse over the notch. It fades and lets your clicks through to whatever is behind it, such as browser tabs. Let go of Ctrl (or stop moving for a moment) and it comes back.

## Settings
- **Appearance**: surface (Deep Obsidian, Pure OLED Black, Frosted Graphite, Liquid Translucent, Ros\u00e9 Nebula, Midnight Lavender, Warm Amber, or any custom tint), accent colour (presets, custom, or matched to your wallpaper), corner curvature, bezel edge radiance and shadow depth.
- **Motion**: curve profiles (Spring, Fluid, Snappy, Linear), speed, staggered content reveal, reduced motion, and a Test animation button.
- **Notch & Position**: size, vertical and horizontal offset, always on top, and what the closed notch shows (clock, battery, privacy dots, audio bars).
- **Tabs & Modules**: switch tabs on or off and drag them into your order.
- **Notifications**: charger and battery-full pills, how long they stay, and a test button.
- **General**: shortcuts, launch at login, export and import your settings, factory reset.
Everything applies to the notch live, and a preview at the top of Settings shows it.

## What is in the notch
Media (whatever Windows is playing, with cover, progress, seeking and controls), Clipboard (pin, delete, clear all), Reminders (calendar and time, snooze), Files (drop in, drag back out), Controls (volume, brightness, Wi-Fi, Bluetooth, Dark Style, Night Light, Airplane, microphone). The arrow on Wi-Fi lists networks to connect to. The arrow on Bluetooth lists your paired devices with **Connect** and **Disconnect**, and **Find new** looks for nearby devices to **Pair**, Apps (your pinned apps and installed apps).

## Notes
- Your settings, pins and reminders are saved in `%APPDATA%\Aether`. Uninstalling keeps them.
- Clipboard history is kept in memory only, except items you pin.
- Translucent shows the desktop through the notch but does not blur it (Windows does not allow a transparent window to blur what is behind it).
- Some features use small PowerShell helpers that ship with the app (`system.ps1`, `media.ps1`, `net.ps1`, `apps.ps1`).
- Fonts: Inter and JetBrains Mono (SIL Open Font License).


## Aether Assistant (AI chat in the notch)
- The sparkle tab is a small chat. It needs an API key: open Settings, Assistant, paste the key and press Save, then Test connection.
- The service is recognised from the start of the key (`nvapi-` NVIDIA, `sk-ant-` Claude, `sk-` OpenAI, `AIza` Gemini). Choose another service, or a custom OpenAI-compatible address, in the same page. Leave the Model box empty and Aether picks a model that is available right now (NVIDIA retires models often); if one is retired it moves to the next by itself. Press Load models to see what your key can use, or type a model to force it.
- **Coral**: the assistant is called Coral. Her name and her instruction are fixed in the app (`assistant.js`) and are not in Settings, so they cannot be changed or imported from a profile. The instruction includes a plain-language guide to Aether's own settings (colours, size, position, tabs, notifications, shortcuts), so she can tell you where to change things. If you change Settings pages later, update the guide in `assistant.js` too.
- **Privacy**: the key is encrypted with Windows (DPAPI) in its own file in the app data folder, is only read by the main process, and is never exported. Chats are kept in memory only and are gone when Aether quits. The notch page itself has no internet access.


## Closed notch (what shows while it is closed)
- Settings > Notch & Position > Closed notch indicators: clock, battery, privacy dots, **Live audio bars**, **Media icon** and **Media title** are separate switches. Turning the bars off keeps the icon and title; turning all three off hides the whole "now playing" part.
- The icon is a music note for songs and a video symbol for videos (Windows tells most players apart; for browsers a wide video-style picture, a video player or a video file name in the title counts as video).
- The closed notch is as wide as what it shows, so the gap at both ends stays the same. A long title is cut with "..." after 96 px.
- If the notch ever opens and closes by itself, look in `%TEMP%\islet-hover.log`: Aether writes a line there when it opens 4 times within 6 seconds.


## Logo and name
The app is called **Aether**. The logo files are in `assets/` (`aether-mark.png`, `aether-wordmark.png`, `aether-logo.png`: white versions for dark backgrounds, and `aether-logo-original.png`: your original with the thin outline) and the icons and installer pictures are in `build/` (`icon.ico`, `installerSidebar.bmp`, `installerHeader.bmp`).
Your data (settings, reminders, saved API key) stays in the same folder it always used (`%APPDATA%\Atoll`), so renaming the app does not reset anything.
