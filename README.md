# Linux Pomodoro

A lightweight **panel Pomodoro timer** for GNOME Shell — a faithful port of the
macOS menu-bar app *Pomo*. A live `MM:SS` countdown sits in the top bar; click it
to open a dark popover with a ruler scrubber, quick presets, and start/pause. It
auto-cycles through focus and break phases and rings an alarm at zero.

![Linux Pomodoro running in the GNOME top bar](docs/demo.gif)

## Features

- **Classic Pomodoro cycle** — focus → short break → focus, with a long break
  every _N_ sessions. Phases auto-chain (optional) and ring an alarm at zero.
- **Panel pill** — live `MM:SS` countdown, or a compact icon-only mode.
- **Scrubber + presets** — drag the tick ruler or click a preset chip to set the
  focus length.
- **Configurable** — focus / short-break / long-break lengths, sessions per long
  break, three editable presets, alarm volume, "auto-mute after 5 seconds",
  panel display mode, increased contrast, and launch at login.
- **Alarm** — bundled looping tone with volume control and a Test button.

## Requirements

- GNOME Shell **45–48** (ES-modules extension API).
- `paplay` (PulseAudio/PipeWire) or the GSound library for alarm playback
  (both standard on GNOME desktops).

## Install

From this folder (`Linux Pomodoro`):

```sh
UUID=linux-pomodoro@local
DEST="$HOME/.local/share/gnome-shell/extensions/$UUID"
mkdir -p "$DEST"
cp -r ./* "$DEST"/
glib-compile-schemas "$DEST/schemas"
```

Then reload GNOME Shell and enable the extension:

- **Wayland:** log out and back in.
- **Xorg:** press `Alt`+`F2`, type `r`, press `Enter`.

```sh
gnome-extensions enable linux-pomodoro@local
gnome-extensions prefs  linux-pomodoro@local   # open settings
```

> Tip: you can package it for the Extensions app with
> `gnome-extensions pack` from this folder, then
> `gnome-extensions install linux-pomodoro@local.shell-extension.zip`,
> which compiles the schema for you.

## Usage

- The panel shows the countdown (expanded) or a timer icon (compact).
- Click it to open the popover: drag the scrubber or tap a preset to set the
  focus length, press **start** / **pause**, and watch the big countdown.
- The **⋯** button reveals **Reset**, **Skip**, **Settings…**, and **Quit**.
  "Quit" disables the extension (GNOME re-enables it on next login unless you
  turn off *Launch at login* in settings).

## Notes

- "Launch at login" maps to enabling/disabling the extension itself — GNOME
  starts enabled extensions automatically when you log in, so there is no
  separate login item.
- The bundled `alarm.wav` is an original synthesized tone (carried over from the
  macOS Pomo app), not a system sound.

## Project layout

```
Linux Pomodoro/
  extension.js     # Entry point: wires settings, engine, alarm, indicator
  indicator.js     # Panel button: countdown pill / compact icon + popover host
  popup.js         # Popover card: header, dots, scrubber, chips, footer
  scrubber.js      # St.DrawingArea ruler scrubber (Cairo)
  timerEngine.js   # Pomodoro cycle logic + 1s ticker
  alarmPlayer.js   # Alarm playback (GSound / paplay) with 5s auto-mute
  notifier.js      # Phase-change notifications
  prefs.js         # libadwaita preferences window
  stylesheet.css   # Phase tints, pill outline, dark popover
  alarm.wav        # Original generated alarm tone
  schemas/         # GSettings schema
```

## License

Released under the [MIT License](LICENSE).
