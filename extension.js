// SPDX-License-Identifier: GPL-2.0-or-later
//
// Printscreen 51: keyboard control of the screenshot selection area on
// GNOME Shell 50, backported from GNOME 51.
//
// Copyright (C) 2026 Lars Pittman
//
// Derived from the changes to js/ui/screenshot.js by Zoey Ahmed in
// GNOME Shell merge request 4013 (GPL-2.0-or-later):
// https://gitlab.gnome.org/GNOME/gnome-shell/-/merge_requests/4013
// The cursor-warping parts of that work are intentionally not ported.

import Clutter from 'gi://Clutter';
import St from 'gi://St';

import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function isVertical(direction) {
    return direction === St.DirectionType.UP || direction === St.DirectionType.DOWN;
}

function directionForKey(symbol) {
    switch (symbol) {
    case Clutter.KEY_Left:
    case Clutter.KEY_KP_Left:
        return St.DirectionType.LEFT;
    case Clutter.KEY_Right:
    case Clutter.KEY_KP_Right:
        return St.DirectionType.RIGHT;
    case Clutter.KEY_Up:
    case Clutter.KEY_KP_Up:
        return St.DirectionType.UP;
    case Clutter.KEY_Down:
    case Clutter.KEY_KP_Down:
        return St.DirectionType.DOWN;
    default:
        return null;
    }
}

export default class Printscreen51Extension extends Extension {
    enable() {
        this._ui = Main.screenshotUI;
        // Keys: step, fine-step, force-selection. Read at use time, so a
        // change applies on the next key press without any signal handling.
        this._settings = this.getSettings();
        this._resetSides();

        this._keyPressId = this._ui.connect('key-press-event',
            (_actor, event) => this._onKeyPress(event));
        this._closedId = this._ui.connect('closed',
            () => this._resetSides());
        // The overlay remembers the last capture type. For keyboard use a
        // fixed starting point matters more, so always start in Selection.
        // open() sets visible last, after restoring the remembered type.
        this._visibleId = this._ui.connect('notify::visible', () => {
            if (this._ui.visible && this._settings.get_boolean('force-selection'))
                this._ui._selectionButton.checked = true;
        });
    }

    disable() {
        if (this._keyPressId) {
            this._ui.disconnect(this._keyPressId);
            this._keyPressId = null;
        }
        if (this._closedId) {
            this._ui.disconnect(this._closedId);
            this._closedId = null;
        }
        if (this._visibleId) {
            this._ui.disconnect(this._visibleId);
            this._visibleId = null;
        }
        this._ui = null;
        this._settings = null;
        this._currentSide = null;
        this._lastResizeDirection = null;
        this._edgeBefore = null;
    }

    _resetSides() {
        this._currentSide = St.DirectionType.LEFT;
        this._lastResizeDirection = St.DirectionType.LEFT;
        // Where each edge was before Shift+arrow sent it to the screen edge.
        this._edgeBefore = new Map();
    }

    // Shift+arrow: the edge on that side goes to the screen edge; pressed
    // again, it comes back to where it was.
    _toggleEdge(direction) {
        const selector = this._ui._areaSelector;
        const prop = {
            [St.DirectionType.LEFT]: '_startX',
            [St.DirectionType.RIGHT]: '_lastX',
            [St.DirectionType.UP]: '_startY',
            [St.DirectionType.DOWN]: '_lastY',
        }[direction];
        const target = {
            [St.DirectionType.LEFT]: 0,
            [St.DirectionType.RIGHT]: selector.width - 1,
            [St.DirectionType.UP]: 0,
            [St.DirectionType.DOWN]: selector.height - 1,
        }[direction];

        const before = this._edgeBefore.get(direction);
        if (selector[prop] === target && before !== undefined) {
            selector[prop] = before;
            this._edgeBefore.delete(direction);
        } else {
            this._edgeBefore.set(direction, selector[prop]);
            selector[prop] = target;
        }
        selector._updateSelectionRect();
    }

    // Runs before the shell's own vfunc_key_press_event (signal handlers run
    // ahead of the class handler), so returning EVENT_STOP takes the key.
    _onKeyPress(event) {
        const ui = this._ui;
        if (!ui._selectionButton.checked)
            return Clutter.EVENT_PROPAGATE;

        const symbol = event.get_key_symbol();
        const modifier = event.get_state();

        if (symbol === Clutter.KEY_r || symbol === Clutter.KEY_R) {
            this._resetArea();
            return Clutter.EVENT_STOP;
        }

        const direction = directionForKey(symbol);
        if (direction === null)
            return Clutter.EVENT_PROPAGATE;

        const alt = modifier & Clutter.ModifierType.MOD1_MASK;
        if (!alt && modifier & Clutter.ModifierType.SHIFT_MASK) {
            this._toggleEdge(direction);
            return Clutter.EVENT_STOP;
        }

        const increment = this._getIncrement(direction, modifier);
        if (alt)
            this._moveInDirection(direction, increment);
        else if (this._settings.get_string('resize-mode') === 'edge')
            this._resizeInDirection(direction, increment);
        else
            this._scaleFromCentre(direction, increment);

        return Clutter.EVENT_STOP;
    }

    _getIncrement(direction, modifier) {
        if (modifier & Clutter.ModifierType.CONTROL_MASK)
            return this._settings.get_int('fine-step');

        if (modifier & Clutter.ModifierType.SHIFT_MASK) {
            const monitor = Main.layoutManager.primaryMonitor;
            return isVertical(direction) ? monitor.height : monitor.width;
        }

        return this._settings.get_int('step');
    }

    _resetArea() {
        const selector = this._ui._areaSelector;

        // This can be called when running headless without any monitors.
        if (Main.layoutManager.primaryIndex !== -1) {
            const monitor =
                Main.layoutManager.monitors[Main.layoutManager.primaryIndex];

            selector._startX = monitor.x + Math.floor(monitor.width * 3 / 8);
            selector._startY = monitor.y + Math.floor(monitor.height * 3 / 8);
            selector._lastX = monitor.x + Math.floor(monitor.width * 5 / 8) - 1;
            selector._lastY = monitor.y + Math.floor(monitor.height * 5 / 8) - 1;
        }

        this._resetSides();
        selector._updateSelectionRect();
    }

    // Returns true when the key changed the axis being resized: the side
    // switches to the new direction and the size stays as it was.
    _maybeChangeResizeDirection(direction) {
        if (isVertical(direction) === isVertical(this._lastResizeDirection))
            return false;

        this._lastResizeDirection = direction;
        this._currentSide = direction;
        return true;
    }

    _resizeInDirection(direction, increment) {
        const selector = this._ui._areaSelector;

        if (this._maybeChangeResizeDirection(direction))
            return;

        let newStartX = selector._startX;
        let newStartY = selector._startY;
        let newLastX = selector._lastX;
        let newLastY = selector._lastY;

        switch (direction) {
        case St.DirectionType.LEFT:
            if (this._currentSide === St.DirectionType.LEFT)
                newStartX -= increment;
            else if (this._currentSide === St.DirectionType.RIGHT)
                newLastX -= increment;
            break;

        case St.DirectionType.RIGHT:
            if (this._currentSide === St.DirectionType.LEFT)
                newStartX += increment;
            else if (this._currentSide === St.DirectionType.RIGHT)
                newLastX += increment;
            break;

        case St.DirectionType.UP:
            if (this._currentSide === St.DirectionType.UP)
                newStartY -= increment;
            else if (this._currentSide === St.DirectionType.DOWN)
                newLastY -= increment;
            break;

        case St.DirectionType.DOWN:
            if (this._currentSide === St.DirectionType.UP)
                newStartY += increment;
            else if (this._currentSide === St.DirectionType.DOWN)
                newLastY += increment;
            break;
        }

        // Keep every edge on the stage, also when a side crosses over the other.
        newStartX = clamp(newStartX, 0, selector.width - 1);
        newLastX = clamp(newLastX, 0, selector.width - 1);
        newStartY = clamp(newStartY, 0, selector.height - 1);
        newLastY = clamp(newLastY, 0, selector.height - 1);

        selector._startX = newStartX;
        selector._startY = newStartY;
        selector._lastX = newLastX;
        selector._lastY = newLastY;
        this._lastResizeDirection = direction;

        selector._updateSelectionRect();
    }

    // Right and Up grow the selection, Left and Down shrink it, both sides
    // moving by half the increment (at least 1 px each, so the 1 px fine step
    // changes the size by 2) and the centre stays put. Growing stops at the
    // stage edge on each side; shrinking stops at a single pixel on the centre.
    _scaleFromCentre(direction, increment) {
        const selector = this._ui._areaSelector;
        const vertical = isVertical(direction);
        const grow = direction === St.DirectionType.RIGHT ||
            direction === St.DirectionType.UP;
        const near = Math.max(1, Math.floor(increment / 2));
        const far = near;

        let [start, last] = vertical
            ? [selector._startY, selector._lastY]
            : [selector._startX, selector._lastX];
        const limit = (vertical ? selector.height : selector.width) - 1;

        if (grow) {
            start = clamp(start - near, 0, limit);
            last = clamp(last + far, 0, limit);
        } else {
            const centre = Math.floor((start + last) / 2);
            start += near;
            last -= far;
            if (start > last)
                start = last = centre;
        }

        if (vertical)
            [selector._startY, selector._lastY] = [start, last];
        else
            [selector._startX, selector._lastX] = [start, last];

        selector._updateSelectionRect();
    }

    _moveInDirection(direction, increment) {
        const selector = this._ui._areaSelector;
        const [,, selectionWidth, selectionHeight] = selector.getGeometry();

        let newStartX = selector._startX;
        let newStartY = selector._startY;
        let newLastX = selector._lastX;
        let newLastY = selector._lastY;

        switch (direction) {
        case St.DirectionType.LEFT:
            newStartX -= increment;
            newLastX -= increment;
            break;
        case St.DirectionType.RIGHT:
            newStartX += increment;
            newLastX += increment;
            break;
        case St.DirectionType.UP:
            newStartY -= increment;
            newLastY -= increment;
            break;
        case St.DirectionType.DOWN:
            newStartY += increment;
            newLastY += increment;
            break;
        }

        // Stop at the stage edge without changing the size.
        if (newStartX < 0 || newLastX < 0) {
            newStartX = 0;
            newLastX = newStartX + (selectionWidth - 1);
        } else if (newLastX > selector.width - 1) {
            newLastX = selector.width - 1;
            newStartX = newLastX - (selectionWidth - 1);
        }

        if (newStartY < 0 || newLastY < 0) {
            newStartY = 0;
            newLastY = newStartY + (selectionHeight - 1);
        } else if (newLastY > selector.height - 1) {
            newLastY = selector.height - 1;
            newStartY = newLastY - (selectionHeight - 1);
        }

        selector._startX = newStartX;
        selector._startY = newStartY;
        selector._lastX = newLastX;
        selector._lastY = newLastY;

        selector._updateSelectionRect();
    }
}
