// prefs.js
//
// The preferences window, mirroring the macOS Pomo Settings screen, built with
// libadwaita. Sections: timer presets, pomodoro, alarm, panel, launch.

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { AlarmPlayer } from './alarmPlayer.js';

const MIN_MINUTES = 1;
const MAX_MINUTES = 90;
const PRESET_COUNT = 3;

export default class LinuxPomodoroPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const alarm = new AlarmPlayer(GLib.build_filenamev([this.path, 'alarm.wav']));
        window.connect('close-request', () => alarm.stop());

        const page = new Adw.PreferencesPage();
        page.add(this._presetsGroup(settings));
        page.add(this._pomodoroGroup(settings));
        page.add(this._alarmGroup(settings, alarm));
        page.add(this._panelGroup(settings));
        page.add(this._launchGroup(settings));
        window.add(page);
    }

    // MARK: - Groups

    _presetsGroup(settings) {
        const group = new Adw.PreferencesGroup({ title: 'Timer presets (min)' });
        for (let index = 0; index < PRESET_COUNT; index++)
            group.add(this._presetRow(settings, index));
        return group;
    }

    _presetRow(settings, index) {
        const presets = settings.get_value('presets').deepUnpack();
        const row = new Adw.SpinRow({
            title: `Preset ${index + 1}`,
            adjustment: new Gtk.Adjustment({
                lower: MIN_MINUTES, upper: MAX_MINUTES, step_increment: 1,
                value: presets[index] ?? MIN_MINUTES,
            }),
        });
        row.connect('notify::value', () => {
            const updated = settings.get_value('presets').deepUnpack();
            updated[index] = row.get_value();
            settings.set_value('presets', new GLib.Variant('ai', updated));
        });
        return row;
    }

    _pomodoroGroup(settings) {
        const group = new Adw.PreferencesGroup({ title: 'Pomodoro (min)' });
        group.add(this._minuteRow(settings, 'focus-minutes', 'Focus'));
        group.add(this._minuteRow(settings, 'short-break-minutes', 'Short break'));
        group.add(this._minuteRow(settings, 'long-break-minutes', 'Long break'));
        group.add(this._spinRow(settings, 'sessions-per-long-break',
            'Long break every N sessions', 1, 12));
        group.add(this._switchRow(settings, 'auto-start-next-phase', 'Auto-start next phase'));
        return group;
    }

    _alarmGroup(settings, alarm) {
        const group = new Adw.PreferencesGroup({ title: 'Alarm' });
        group.add(this._volumeRow(settings));
        group.add(this._switchRow(settings, 'auto-mute', 'Automatically mute after 5 seconds'));
        group.add(this._switchRow(settings, 'show-notifications',
            'Show notification when a period is done'));
        group.add(this._alarmButtonsRow(settings, alarm));
        return group;
    }

    _panelGroup(settings) {
        const group = new Adw.PreferencesGroup({ title: 'Panel' });
        group.add(this._menuBarModeRow(settings));
        group.add(this._switchRow(settings, 'increase-contrast', 'Increase contrast'));
        return group;
    }

    _launchGroup(settings) {
        const group = new Adw.PreferencesGroup({ title: 'Startup' });
        const row = new Adw.SwitchRow({
            title: 'Launch at login',
            subtitle: 'Enables or disables the extension. GNOME starts enabled ' +
                'extensions automatically when you log in.',
        });
        row.set_active(this._isExtensionEnabled());
        row.connect('notify::active', () => this._setExtensionEnabled(row.get_active()));
        group.add(row);
        return group;
    }

    // MARK: - Reusable rows

    _minuteRow(settings, key, title) {
        return this._spinRow(settings, key, title, MIN_MINUTES, MAX_MINUTES);
    }

    _spinRow(settings, key, title, lower, upper) {
        const row = new Adw.SpinRow({
            title,
            adjustment: new Gtk.Adjustment({
                lower, upper, step_increment: 1, value: settings.get_int(key),
            }),
        });
        settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }

    _switchRow(settings, key, title) {
        const row = new Adw.SwitchRow({ title });
        settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
        return row;
    }

    _volumeRow(settings) {
        const row = new Adw.ActionRow({ title: 'Alarm volume' });
        const scale = new Gtk.Scale({
            orientation: Gtk.Orientation.HORIZONTAL,
            adjustment: new Gtk.Adjustment({ lower: 0, upper: 1, step_increment: 0.05 }),
            hexpand: true, valign: Gtk.Align.CENTER, draw_value: false, width_request: 180,
        });
        scale.set_value(settings.get_double('alarm-volume'));
        scale.connect('value-changed', () =>
            settings.set_double('alarm-volume', scale.get_value()));
        row.add_suffix(scale);
        return row;
    }

    _alarmButtonsRow(settings, alarm) {
        const row = new Adw.ActionRow({ title: 'Test alarm' });
        const test = new Gtk.Button({ label: 'Test', valign: Gtk.Align.CENTER });
        test.connect('clicked', () =>
            alarm.play(settings.get_double('alarm-volume'),
                settings.get_boolean('auto-mute')));
        const stop = new Gtk.Button({ label: 'Stop', valign: Gtk.Align.CENTER });
        stop.connect('clicked', () => alarm.stop());
        row.add_suffix(test);
        row.add_suffix(stop);
        return row;
    }

    _menuBarModeRow(settings) {
        const modes = ['compact', 'expanded'];
        const row = new Adw.ComboRow({
            title: 'Panel indicator',
            model: Gtk.StringList.new(modes),
            selected: modes.indexOf(settings.get_string('menu-bar-mode')),
        });
        row.connect('notify::selected', () =>
            settings.set_string('menu-bar-mode', modes[row.get_selected()]));
        return row;
    }

    // MARK: - Launch-at-login helpers

    _shellSettings() {
        return new Gio.Settings({ schema_id: 'org.gnome.shell' });
    }

    _isExtensionEnabled() {
        return this._shellSettings().get_strv('enabled-extensions').includes(this.uuid);
    }

    _setExtensionEnabled(enabled) {
        const shell = this._shellSettings();
        const current = shell.get_strv('enabled-extensions');
        const has = current.includes(this.uuid);
        if (enabled && !has)
            shell.set_strv('enabled-extensions', [...current, this.uuid]);
        else if (!enabled && has)
            shell.set_strv('enabled-extensions', current.filter(u => u !== this.uuid));
    }
}
