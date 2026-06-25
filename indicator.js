// indicator.js
//
// The panel button: a live countdown pill (expanded) or a timer icon (compact),
// hosting the Pomodoro popover. A port of the macOS Pomo MenuBarLabel plus the
// MenuBarExtra host.

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { PomodoroCard } from './popup.js';

export const PomodoroIndicator = GObject.registerClass(
class PomodoroIndicator extends PanelMenu.Button {
    _init(engine, settings, callbacks) {
        super._init(0.5, 'Linux Pomodoro', false);
        this._engine = engine;
        this._settings = settings;

        this._label = new St.Label({
            style_class: 'linux-pomodoro-pill',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._icon = new St.Icon({
            icon_name: 'alarm-symbolic',
            style_class: 'system-status-icon',
        });
        this._box = new St.BoxLayout({ style_class: 'panel-status-indicators-box' });
        this._box.add_child(this._label);
        this._box.add_child(this._icon);
        this.add_child(this._box);

        this._card = new PomodoroCard(engine, settings, callbacks);
        const item = new PopupMenu.PopupBaseMenuItem({ reactive: false, can_focus: false });
        item.add_child(this._card);
        this.menu.addMenuItem(item);

        this._changedId = engine.connect('changed', () => this._sync());
        this._modeChangedId = settings.connect(
            'changed::menu-bar-mode', () => this._sync());
        this._presetsChangedId = settings.connect(
            'changed::presets', () => this._card.refreshPresets());
        this._sync();
    }

    _sync() {
        const expanded = this._settings.get_string('menu-bar-mode') === 'expanded';
        this._label.visible = expanded;
        this._icon.visible = !expanded;
        this._label.text = this._engine.displayString;
        this._card.update();
    }

    destroy() {
        if (this._changedId) {
            this._engine.disconnect(this._changedId);
            this._changedId = 0;
        }
        if (this._modeChangedId) {
            this._settings.disconnect(this._modeChangedId);
            this._modeChangedId = 0;
        }
        if (this._presetsChangedId) {
            this._settings.disconnect(this._presetsChangedId);
            this._presetsChangedId = 0;
        }
        super.destroy();
    }
});
