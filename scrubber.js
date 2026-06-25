// scrubber.js
//
// A ruler-style tick scrubber for setting the focus duration by dragging
// (fine ticks, taller ticks every 5 min, a white playhead at the selected
// value). A port of the macOS Pomo ScrubberView, drawn with Cairo.

import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';

const MIN_MINUTES = 1;
const MAX_MINUTES = 90;
const MAJOR_EVERY = 5;
const SCRUBBER_HEIGHT = 56;

export const ScrubberView = GObject.registerClass(
class ScrubberView extends St.DrawingArea {
    _init(highContrast, onChanged) {
        super._init({
            style_class: 'linux-pomodoro-scrubber',
            height: SCRUBBER_HEIGHT,
            reactive: true,
            x_expand: true,
        });
        this._minutes = MIN_MINUTES;
        this._highContrast = highContrast;
        this._onChanged = onChanged;
        this._dragging = false;
        this.connect('repaint', () => this._draw());
        this.connect('button-press-event', (_a, e) => this._onPress(e));
        this.connect('motion-event', (_a, e) => this._onMotion(e));
        this.connect('button-release-event', () => this._onRelease());
    }

    setMinutes(minutes) {
        this._minutes = Math.min(Math.max(minutes, MIN_MINUTES), MAX_MINUTES);
        this.queue_repaint();
    }

    setHighContrast(highContrast) {
        this._highContrast = highContrast;
        this.queue_repaint();
    }

    _onPress(event) {
        this._dragging = true;
        this._updateFromEvent(event);
        return Clutter.EVENT_STOP;
    }

    _onMotion(event) {
        if (!this._dragging)
            return Clutter.EVENT_PROPAGATE;
        this._updateFromEvent(event);
        return Clutter.EVENT_STOP;
    }

    _onRelease() {
        this._dragging = false;
        return Clutter.EVENT_STOP;
    }

    _updateFromEvent(event) {
        const [width] = this.get_size();
        if (width <= 0)
            return;
        const [stageX] = event.get_coords();
        const [ok, localX] = this.transform_stage_point(stageX, 0);
        if (!ok)
            return;
        const fraction = Math.min(Math.max(localX / width, 0), 1);
        const value = Math.round(fraction * MAX_MINUTES);
        const clamped = Math.min(Math.max(value, MIN_MINUTES), MAX_MINUTES);
        if (clamped !== this._minutes) {
            this._minutes = clamped;
            this.queue_repaint();
        }
        if (this._onChanged)
            this._onChanged(clamped);
    }

    _draw() {
        const [width, height] = this.get_surface_size();
        const cr = this.get_context();
        this._drawTicks(cr, width, height);
        this._drawPlayhead(cr, width, height);
        cr.$dispose();
    }

    _drawTicks(cr, width, height) {
        const alpha = this._highContrast ? 0.55 : 0.32;
        cr.setSourceRGBA(1, 1, 1, alpha);
        cr.setLineWidth(1);
        for (let tick = 0; tick <= MAX_MINUTES; tick++) {
            const x = width * tick / MAX_MINUTES;
            const isMajor = tick % MAJOR_EVERY === 0;
            const tickHeight = height * (isMajor ? 0.62 : 0.34);
            const y = (height - tickHeight) / 2;
            cr.moveTo(x, y);
            cr.lineTo(x, y + tickHeight);
        }
        cr.stroke();
    }

    _drawPlayhead(cr, width, height) {
        const x = width * this._minutes / MAX_MINUTES;
        cr.setSourceRGBA(1, 1, 1, 1);
        cr.setLineWidth(3);
        cr.moveTo(x, 2);
        cr.lineTo(x, height - 2);
        cr.stroke();
    }
});
