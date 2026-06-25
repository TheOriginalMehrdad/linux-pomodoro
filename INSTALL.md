# Installing Linux Pomodoro (Ubuntu / GNOME)

## Requirements

- **GNOME Shell 45–48** — Ubuntu **23.10 or newer** (24.04 LTS = GNOME 46).
  Check with `gnome-shell --version`. Ubuntu 22.04 (GNOME 42) is too old.
- **`paplay`** for the alarm sound — provided by the `pulseaudio-utils` package:
  ```sh
  sudo apt install -y pulseaudio-utils
  ```
  (Works on Ubuntu's PipeWire via the PulseAudio shim.)
- `glib-compile-schemas` to build the settings schema — if missing:
  ```sh
  sudo apt install -y libglib2.0-dev-bin
  ```

## Install

The installed folder **must be named after the UUID** (no spaces). Default UUID
is `linux-pomodoro@local` (set in `metadata.json` → `"uuid"`).

```sh
UUID=linux-pomodoro@local
SRC="$HOME/Desktop/Linux Pomodoro"          # where you copied this folder
DEST="$HOME/.local/share/gnome-shell/extensions/$UUID"

mkdir -p "$DEST"
cp -r "$SRC/"* "$DEST"/
glib-compile-schemas "$DEST/schemas"
```

## Reload the shell

- **Wayland (Ubuntu default):** log out and log back in.
- **Xorg session:** press `Alt`+`F2`, type `r`, press `Enter`.

## Enable

```sh
gsettings set org.gnome.shell disable-user-extensions false
gnome-extensions enable linux-pomodoro@local
gnome-extensions info  linux-pomodoro@local     # expect State: ACTIVE
```

A countdown pill appears in the top bar. Click it for the timer; open settings
with:

```sh
gnome-extensions prefs linux-pomodoro@local
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `No UUID given` on enable | You're using an empty shell variable — type the literal UUID: `gnome-extensions enable linux-pomodoro@local`. |
| No alarm sound | Install `pulseaudio-utils` (see Requirements), then test: `paplay "$DEST/alarm.wav"`. |
| `schema not found` error | You skipped `glib-compile-schemas "$DEST/schemas"`. |
| Pill never appears | Confirm `gnome-shell --version` is 45+, then watch logs: `journalctl --user -f -o cat \| grep -i pomodoro`. |

## Changing the UUID

Pick any `name@author` (no spaces). Keep these two in sync: the `"uuid"` in
`metadata.json` **and** the installed folder name. Nothing else needs editing —
the code reads the UUID from metadata at runtime.
