// alarmPlayer.js
//
// Plays the end-of-phase alarm using the bundled alarm.wav, with volume control
// and optional auto-mute after a few seconds. Prefers the GSound library; falls
// back to a `paplay` subprocess. The bundled alarm.wav is an original generated
// tone (carried over from the macOS Pomo app, no third-party audio).

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

const AUTO_MUTE_DELAY_SECONDS = 5;

export class AlarmPlayer {
    constructor(alarmPath) {
        this._alarmPath = alarmPath;
        this._muteTimeoutId = 0;
        this._subprocess = null;
        this._gsound = this._tryCreateGSoundContext();
        this._cancellable = null;
    }

    // Start the alarm. `volume` is 0..1.
    play(volume, autoMute) {
        this.stop();
        const clamped = Math.min(Math.max(volume, 0), 1);
        if (!this._playWithGSound(clamped) && !this._playWithPaplay(clamped)) {
            log('Linux Pomodoro: no audio backend available for alarm');
            return;
        }
        if (autoMute)
            this._scheduleMute();
    }

    // Stop any active alarm and cancel a pending auto-mute.
    stop() {
        if (this._muteTimeoutId) {
            GLib.Source.remove(this._muteTimeoutId);
            this._muteTimeoutId = 0;
        }
        if (this._cancellable) {
            this._cancellable.cancel();
            this._cancellable = null;
        }
        if (this._subprocess) {
            this._subprocess.force_exit();
            this._subprocess = null;
        }
    }

    _tryCreateGSoundContext() {
        try {
            const GSound = imports.gi.GSound;
            const ctx = new GSound.Context();
            ctx.init(null);
            this._GSound = GSound;
            return ctx;
        } catch (_e) {
            return null;
        }
    }

    _playWithGSound(volume) {
        if (!this._gsound)
            return false;
        try {
            this._cancellable = new Gio.Cancellable();
            this._gsound.play_full({
                'media.filename': this._alarmPath,
                'canberra.volume': String(volume),
            }, this._cancellable, null);
            return true;
        } catch (e) {
            log(`Linux Pomodoro: GSound playback failed: ${e}`);
            return false;
        }
    }

    _playWithPaplay(volume) {
        const paplay = GLib.find_program_in_path('paplay');
        if (!paplay)
            return false;
        try {
            // paplay volume is a PA_VOLUME integer; 65536 == 100%.
            const paVolume = Math.round(volume * 65536);
            this._subprocess = Gio.Subprocess.new(
                [paplay, `--volume=${paVolume}`, this._alarmPath],
                Gio.SubprocessFlags.NONE);
            return true;
        } catch (e) {
            log(`Linux Pomodoro: paplay playback failed: ${e}`);
            return false;
        }
    }

    _scheduleMute() {
        this._muteTimeoutId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, AUTO_MUTE_DELAY_SECONDS, () => {
                this._muteTimeoutId = 0;
                this.stop();
                return GLib.SOURCE_REMOVE;
            });
    }
}
