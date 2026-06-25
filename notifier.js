// notifier.js
//
// Best-effort phase-change notifications. Defensive: any failure is ignored so
// the core timer keeps working. Mirrors the macOS Pomo Notifier. Uses the
// stable Main.notify helper so it works across GNOME Shell 45–48.

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { phaseTitle } from './timerEngine.js';

export class Notifier {
    // Post a notification announcing the phase that just finished and the next.
    notifyPhaseChange(finished, next) {
        try {
            const title = `${phaseTitle(finished)} complete`;
            const body = `Time for ${phaseTitle(next).toLowerCase()}.`;
            Main.notify(title, body);
        } catch (e) {
            log(`Linux Pomodoro: notification failed: ${e}`);
        }
    }

    destroy() {
        // Nothing to tear down; Main.notify is fire-and-forget.
    }
}
