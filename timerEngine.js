// timerEngine.js
//
// Drives the Pomodoro cycle: focus -> break -> focus, with a 1s ticker.
// A faithful port of the macOS Pomo TimerEngine. Emits `changed` whenever the
// UI needs to refresh and `phase-changed` after a transition.

import GObject from 'gi://GObject';
import GLib from 'gi://GLib';

const SECONDS_PER_MINUTE = 60;
const MIN_MINUTES = 1;
const MAX_MINUTES = 90;

// The three Pomodoro phases, with display title and CSS tint class.
export const Phase = {
    FOCUS: 'focus',
    SHORT_BREAK: 'shortBreak',
    LONG_BREAK: 'longBreak',
};

export function phaseTitle(phase) {
    switch (phase) {
    case Phase.FOCUS: return 'Focus';
    case Phase.SHORT_BREAK: return 'Short Break';
    case Phase.LONG_BREAK: return 'Long Break';
    default: return '';
    }
}

export function phaseStyleClass(phase) {
    switch (phase) {
    case Phase.FOCUS: return 'linux-pomodoro-focus';
    case Phase.SHORT_BREAK: return 'linux-pomodoro-short';
    case Phase.LONG_BREAK: return 'linux-pomodoro-long';
    default: return '';
    }
}

export const TimerEngine = GObject.registerClass({
    Signals: {
        'changed': {},
        'phase-changed': { param_types: [GObject.TYPE_STRING, GObject.TYPE_STRING] },
    },
}, class TimerEngine extends GObject.Object {
    _init(settings, alarm) {
        super._init();
        this._settings = settings;
        this._alarm = alarm;
        this.phase = Phase.FOCUS;
        this.isRunning = false;
        this.completedFocusSessions = 0;
        this.remaining = this._minutesFor(Phase.FOCUS) * SECONDS_PER_MINUTE;
        this._tickerId = 0;
        // Keep the idle focus countdown in sync when durations change in prefs.
        this._focusChangedId = this._settings.connect(
            'changed::focus-minutes', () => this._onFocusMinutesChanged());
    }

    // MARK: - Derived state

    get displayString() {
        const minutes = Math.floor(this.remaining / SECONDS_PER_MINUTE);
        const seconds = this.remaining % SECONDS_PER_MINUTE;
        return '%02d:%02d'.format(minutes, seconds);
    }

    get currentPhaseDuration() {
        return this._minutesFor(this.phase) * SECONDS_PER_MINUTE;
    }

    get progress() {
        const total = this.currentPhaseDuration;
        if (total <= 0)
            return 0;
        return (total - this.remaining) / total;
    }

    // MARK: - Controls

    toggle() {
        this.isRunning ? this.pause() : this.start();
    }

    start() {
        this._alarm.stop();
        this._beginCountdown();
    }

    pause() {
        this.isRunning = false;
        this._stopTicker();
        this.emit('changed');
    }

    reset() {
        this._alarm.stop();
        this.pause();
        this.remaining = this.currentPhaseDuration;
        this.emit('changed');
    }

    // Move to the next phase immediately without ringing the alarm.
    skip() {
        this._alarm.stop();
        this.pause();
        this._transition(false);
        this.remaining = this.currentPhaseDuration;
        this.emit('changed');
    }

    testAlarm() {
        this._alarm.play(this._settings.get_double('alarm-volume'),
            this._settings.get_boolean('auto-mute'));
    }

    stopAlarm() {
        this._alarm.stop();
    }

    // Set the focus length from the scrubber / presets (only while idle in focus).
    setFocusMinutes(minutes) {
        const clamped = Math.min(Math.max(minutes, MIN_MINUTES), MAX_MINUTES);
        this._settings.set_int('focus-minutes', clamped);
        if (this.phase === Phase.FOCUS && !this.isRunning)
            this.remaining = clamped * SECONDS_PER_MINUTE;
        this.emit('changed');
    }

    destroy() {
        this._stopTicker();
        this._alarm.stop();
        if (this._focusChangedId) {
            this._settings.disconnect(this._focusChangedId);
            this._focusChangedId = 0;
        }
    }

    // MARK: - Ticking

    // Start ticking the current phase without silencing a ringing alarm, so the
    // end-of-phase alarm keeps playing (until auto-mute) as the next phase begins.
    _beginCountdown() {
        if (this.remaining <= 0)
            this.remaining = this.currentPhaseDuration;
        if (this.isRunning)
            return;
        this.isRunning = true;
        this._startTicker();
        this.emit('changed');
    }

    _startTicker() {
        this._stopTicker();
        this._tickerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._tick();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopTicker() {
        if (this._tickerId) {
            GLib.Source.remove(this._tickerId);
            this._tickerId = 0;
        }
    }

    _tick() {
        if (this.remaining > 1) {
            this.remaining -= 1;
            this.emit('changed');
            return;
        }
        this.remaining = 0;
        this._completePhase();
    }

    // MARK: - Phase transitions

    _completePhase() {
        this._stopTicker();
        this.isRunning = false;
        this._alarm.play(this._settings.get_double('alarm-volume'),
            this._settings.get_boolean('auto-mute'));
        const finished = this.phase;
        this._transition(true);
        this.emit('phase-changed', finished, this.phase);
        this.remaining = this.currentPhaseDuration;
        if (this._settings.get_boolean('auto-start-next-phase'))
            this._beginCountdown();
        this.emit('changed');
    }

    // Advance `phase` to the next one in the cycle.
    _transition(countCompletedFocus) {
        if (this.phase === Phase.FOCUS) {
            if (countCompletedFocus)
                this.completedFocusSessions += 1;
            const perLong = this._settings.get_int('sessions-per-long-break');
            const isLong = this.completedFocusSessions > 0 &&
                this.completedFocusSessions % perLong === 0;
            this.phase = isLong ? Phase.LONG_BREAK : Phase.SHORT_BREAK;
        } else {
            this.phase = Phase.FOCUS;
        }
    }

    _minutesFor(phase) {
        switch (phase) {
        case Phase.FOCUS: return this._settings.get_int('focus-minutes');
        case Phase.SHORT_BREAK: return this._settings.get_int('short-break-minutes');
        case Phase.LONG_BREAK: return this._settings.get_int('long-break-minutes');
        default: return 0;
        }
    }

    _onFocusMinutesChanged() {
        if (this.phase !== Phase.FOCUS || this.isRunning)
            return;
        this.remaining = this._settings.get_int('focus-minutes') * SECONDS_PER_MINUTE;
        this.emit('changed');
    }
});
