// extension.js
//
// Entry point for the Linux Pomodoro GNOME Shell extension. Wires together the
// settings, timer engine, alarm, notifier, panel indicator and popover — the
// GNOME equivalent of the macOS Pomo PomoApp scene graph.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { TimerEngine } from './timerEngine.js';
import { AlarmPlayer } from './alarmPlayer.js';
import { Notifier } from './notifier.js';
import { PomodoroIndicator } from './indicator.js';

export default class LinuxPomodoroExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        const alarmPath = GLib.build_filenamev([this.path, 'alarm.wav']);
        this._alarm = new AlarmPlayer(alarmPath);
        this._notifier = new Notifier();
        this._engine = new TimerEngine(this._settings, this._alarm);

        this._phaseChangedId = this._engine.connect(
            'phase-changed', (_engine, finished, next) => {
                if (this._settings.get_boolean('show-notifications'))
                    this._notifier.notifyPhaseChange(finished, next);
            });

        this._indicator = new PomodoroIndicator(this._engine, this._settings, {
            openPrefs: () => this.openPreferences(),
            quit: () => this._quit(),
        });
        Main.panel.addToStatusArea(this.uuid, this._indicator);
    }

    disable() {
        if (this._phaseChangedId) {
            this._engine.disconnect(this._phaseChangedId);
            this._phaseChangedId = 0;
        }
        this._indicator?.destroy();
        this._indicator = null;
        this._engine?.destroy();
        this._engine = null;
        this._notifier?.destroy();
        this._notifier = null;
        this._alarm?.stop();
        this._alarm = null;
        this._settings = null;
    }

    // "Quit": mirror the macOS Quit action by disabling the extension. The shell
    // would otherwise auto-start it on next login (see the launch-at-login note
    // in prefs).
    _quit() {
        const shellSettings = this._extensionManagerSettings();
        if (!shellSettings)
            return;
        const enabled = shellSettings.get_strv('enabled-extensions')
            .filter(uuid => uuid !== this.uuid);
        shellSettings.set_strv('enabled-extensions', enabled);
    }

    _extensionManagerSettings() {
        try {
            return new Gio.Settings({ schema_id: 'org.gnome.shell' });
        } catch (e) {
            log(`Linux Pomodoro: cannot access org.gnome.shell settings: ${e}`);
            return null;
        }
    }
}
