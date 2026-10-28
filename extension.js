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

const SELECTION_KEYBOARD_INCREMENT = 5;
const CTRL_SELECTION_KEYBOARD_INCREMENT = 1;

// GNOME 51 moves with Alt and jumps to the edge with Shift. Swapped here:
// Shift is the easier key to hold, and Alt is often remapped. To match
// GNOME 51 exactly, exchange the two masks.
const MOVE_MASK = Clutter.ModifierType.SHIFT_MASK;
const EDGE_MASK = Clutter.ModifierType.MOD1_MASK;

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
        this._resetSides();

        this._keyPressId = this._ui.connect('key-press-event',
            (_actor, event) => this._onKeyPress(event));
        this._closedId = this._ui.connect('closed',
            () => this._resetSides());
        // The overlay remembers the last capture type. For keyboard use a
        // fixed starting point matters more, so always start in Selection.
        // open() sets visible last, after restoring the remembered type.
        this._visibleId = this._ui.connect('notify::visible', () => {
            if (this._ui.visible)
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
        this._currentSide = null;
        this._lastResizeDirection = null;
    }

    _resetSides() {
        this._currentSide = St.DirectionType.LEFT;
        this._lastResizeDirection = St.DirectionType.LEFT;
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

        const increment = this._getIncrement(direction, modifier);
        if (modifier & MOVE_MASK)
            this._moveInDirection(direction, increment);
        else
            this._resizeInDirection(direction, increment);

        return Clutter.EVENT_STOP;
    }

    _getIncrement(direction, modifier) {
        if (modifier & Clutter.ModifierType.CONTROL_MASK)
            return CTRL_SELECTION_KEYBOARD_INCREMENT;

        if (modifier & EDGE_MASK) {
            const monitor = Main.layoutManager.primaryMonitor;
            return isVertical(direction) ? monitor.height : monitor.width;
        }

        return SELECTION_KEYBOARD_INCREMENT;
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
