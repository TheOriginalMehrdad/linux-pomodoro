// popup.js
//
// The dropdown card: dark scrubber UI with presets, a start/pause control, and
// a large countdown. A port of the macOS Pomo TimerPopoverView. The header's
// overflow (ellipsis) button reveals Reset / Skip / Settings… / Quit, matching
// the macOS overflow menu contents.

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

import { phaseTitle, phaseStyleClass } from './timerEngine.js';
import { ScrubberView } from './scrubber.js';

export const PomodoroCard = GObject.registerClass(
class PomodoroCard extends St.BoxLayout {
    _init(engine, settings, callbacks) {
        super._init({
            vertical: true,
            style_class: 'linux-pomodoro-card',
            x_expand: true,
        });
        this._engine = engine;
        this._settings = settings;
        this._callbacks = callbacks; // { openPrefs, quit }
        this._dots = [];
        this._buildHeader();
        this._scrubber = new ScrubberView(
            settings.get_boolean('increase-contrast'),
            minutes => this._engine.setFocusMinutes(minutes));
        this.add_child(this._scrubber);
        this._buildPresetChips();
        this.add_child(new St.Widget({ style_class: 'linux-pomodoro-divider', height: 1 }));
        this._buildActions();
        this._buildFooter();
        this.update();
    }

    // MARK: - Build

    _buildHeader() {
        const header = new St.BoxLayout({ style_class: 'linux-pomodoro-header', x_expand: true });
        const left = new St.BoxLayout({ vertical: true, x_expand: true });
        this._phaseLabel = new St.Label({ style_class: 'linux-pomodoro-phase' });
        this._dotsBox = new St.BoxLayout({ style_class: 'linux-pomodoro-dots' });
        left.add_child(this._phaseLabel);
        left.add_child(this._dotsBox);
        header.add_child(left);

        this._overflow = new St.Button({
            style_class: 'linux-pomodoro-overflow',
            label: '⋯', // horizontal ellipsis
            y_align: Clutter.ActorAlign.START,
        });
        this._overflow.connect('clicked', () => this._toggleActions());
        header.add_child(this._overflow);
        this.add_child(header);
    }

    _buildPresetChips() {
        this._chipsBox = new St.BoxLayout({ style_class: 'linux-pomodoro-chips' });
        this.add_child(this._chipsBox);
        this._rebuildChips();
    }

    _rebuildChips() {
        this._chipsBox.destroy_all_children();
        for (const minutes of this._settings.get_value('presets').deepUnpack()) {
            const chip = new St.Button({
                style_class: 'linux-pomodoro-chip',
                label: `${minutes}m`,
            });
            chip.connect('clicked', () => this._engine.setFocusMinutes(minutes));
            this._chipsBox.add_child(chip);
        }
    }

    _buildActions() {
        this._actions = new St.BoxLayout({
            style_class: 'linux-pomodoro-actions',
            vertical: true,
            visible: false,
        });
        this._addActionButton('Reset', () => this._engine.reset());
        this._addActionButton('Skip', () => this._engine.skip());
        this._addActionButton('Settings…', () => this._callbacks.openPrefs());
        this._addActionButton('Quit', () => this._callbacks.quit());
        this.add_child(this._actions);
    }

    _addActionButton(label, onClick) {
        const button = new St.Button({ style_class: 'linux-pomodoro-action', label, x_expand: true });
        button.connect('clicked', () => {
            this._actions.visible = false;
            onClick();
        });
        this._actions.add_child(button);
    }

    _buildFooter() {
        const footer = new St.BoxLayout({ style_class: 'linux-pomodoro-footer', x_expand: true });
        this._toggleButton = new St.Button({ style_class: 'linux-pomodoro-toggle', label: 'start' });
        this._toggleButton.connect('clicked', () => this._engine.toggle());
        footer.add_child(this._toggleButton);
        footer.add_child(new St.Widget({ x_expand: true }));
        this._countdown = new St.Label({ style_class: 'linux-pomodoro-countdown' });
        footer.add_child(this._countdown);
        this.add_child(footer);
    }

    // MARK: - Update

    update() {
        const phase = this._engine.phase;
        const highContrast = this._settings.get_boolean('increase-contrast');
        this._phaseLabel.text = phaseTitle(phase);
        this._setPhaseClass(phase);
        this._updateDots();
        if (highContrast)
            this.add_style_class_name('high-contrast');
        else
            this.remove_style_class_name('high-contrast');
        this._scrubber.setMinutes(this._settings.get_int('focus-minutes'));
        this._scrubber.setHighContrast(highContrast);
        this._toggleButton.label = this._engine.isRunning ? 'pause' : 'start';
        this._countdown.text = this._engine.displayString;
    }

    _setPhaseClass(phase) {
        this._phaseLabel.remove_style_class_name('linux-pomodoro-focus');
        this._phaseLabel.remove_style_class_name('linux-pomodoro-short');
        this._phaseLabel.remove_style_class_name('linux-pomodoro-long');
        this._phaseLabel.add_style_class_name(phaseStyleClass(phase));
    }

    _updateDots() {
        const total = Math.max(this._settings.get_int('sessions-per-long-break'), 1);
        const filled = this._engine.completedFocusSessions % total;
        if (this._dots.length !== total)
            this._rebuildDots(total);
        this._dots.forEach((dot, index) => {
            dot.remove_style_class_name('filled');
            if (index < filled)
                dot.add_style_class_name('filled');
        });
    }

    _rebuildDots(total) {
        this._dotsBox.destroy_all_children();
        this._dots = [];
        for (let i = 0; i < total; i++) {
            const dot = new St.Widget({ style_class: 'linux-pomodoro-dot' });
            this._dotsBox.add_child(dot);
            this._dots.push(dot);
        }
    }

    _toggleActions() {
        this._actions.visible = !this._actions.visible;
    }

    refreshPresets() {
        this._rebuildChips();
    }
});
