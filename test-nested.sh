#!/usr/bin/env bash
# Start a nested GNOME Shell (its own window) and open ITS screenshot overlay.
# Pressing Print inside the nested window does not work: the host desktop
# grabs Print first and opens its own, stock overlay. So the overlay is opened
# over the nested session's D-Bus instead. Esc closes it; closing the window
# ends the nested session.
set -euo pipefail
exec dbus-run-session -- bash -c '
  gnome-shell --devkit &
  shell=$!
  for _ in $(seq 1 60); do
    gdbus introspect --session --dest org.gnome.Shell \
      --object-path /org/gnome/Shell/Screenshot >/dev/null 2>&1 && break
    sleep 0.5
  done
  sleep 1
  gdbus call --session --dest org.gnome.Shell \
    --object-path /org/gnome/Shell/Screenshot \
    --method org.gnome.Shell.Screenshot.InteractiveScreenshot >/dev/null &
  wait $shell
'
