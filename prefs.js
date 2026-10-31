// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 Lars Pittman

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

function spinRow(settings, key, title, subtitle, upper) {
    const row = new Adw.SpinRow({
        title,
        subtitle,
        adjustment: new Gtk.Adjustment({
            lower: 1,
            upper,
            step_increment: 1,
            page_increment: 10,
        }),
    });
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

export default class Printscreen51Preferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        const group = new Adw.PreferencesGroup({
            title: 'Keyboard selection',
            description: 'Arrows resize, Alt+arrows move, Shift jumps to the screen edge, R resets.',
        });

        const modes = ['centre', 'edge'];
        const mode = new Adw.ComboRow({
            title: 'Arrow keys',
            subtitle: 'How an arrow changes the selection',
            model: new Gtk.StringList({strings: [
                'Grow and shrink from the centre (Right/Up bigger, Left/Down smaller)',
                'Move the nearest edge (GNOME 51)',
            ]}),
        });
        mode.selected = Math.max(0, modes.indexOf(settings.get_string('resize-mode')));
        mode.connect('notify::selected',
            () => settings.set_string('resize-mode', modes[mode.selected]));
        group.add(mode);
        group.add(spinRow(settings, 'step', 'Step',
            'Pixels per arrow key press', 500));
        group.add(spinRow(settings, 'fine-step', 'Fine step',
            'Pixels per arrow key press with Ctrl held', 100));

        const forceSelection = new Adw.SwitchRow({
            title: 'Always open in Selection mode',
            subtitle: 'Instead of the last used capture type',
        });
        settings.bind('force-selection', forceSelection, 'active',
            Gio.SettingsBindFlags.DEFAULT);
        group.add(forceSelection);

        const page = new Adw.PreferencesPage();
        page.add(group);
        window.add(page);
    }
}
