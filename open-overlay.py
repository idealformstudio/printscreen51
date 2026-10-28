#!/usr/bin/env python3
# Open the screenshot overlay of the GNOME Shell on this session bus.
#
# The shell only honours InteractiveScreenshot from a caller that owns
# org.gnome.SettingsDaemon.MediaKeys or the GNOME portal backend name. Inside a
# dbus-run-session (see test-nested.sh) no media-keys daemon runs, so this owns
# that name, makes the call, and holds the name until the overlay returns.
import sys

import gi
gi.require_version('Gio', '2.0')
gi.require_version('GLib', '2.0')
from gi.repository import Gio, GLib  # noqa: E402

NAME = 'org.gnome.SettingsDaemon.MediaKeys'
loop = GLib.MainLoop()
status = 0


def on_acquired(conn, _name):
    global status
    try:
        conn.call_sync('org.gnome.Shell', '/org/gnome/Shell/Screenshot',
                       'org.gnome.Shell.Screenshot', 'InteractiveScreenshot',
                       None, None, Gio.DBusCallFlags.NONE, GLib.MAXINT, None)
    except GLib.Error as err:
        print(f'InteractiveScreenshot failed: {err.message}', file=sys.stderr)
        status = 1
    loop.quit()


def on_lost(_conn, name):
    global status
    print(f'could not own {name}; is a media-keys daemon running here?',
          file=sys.stderr)
    status = 1
    loop.quit()


Gio.bus_own_name(Gio.BusType.SESSION, NAME, Gio.BusNameOwnerFlags.NONE,
                 None, on_acquired, on_lost)
loop.run()
sys.exit(status)
