# Printscreen 51

Keyboard control of the selection area in GNOME's screenshot overlay, on
GNOME Shell 50.

GNOME 51 lets you resize and move the screenshot selection with the arrow
keys. That change ships with Ubuntu 26.10, but an LTS desktop (Ubuntu 26.04,
GNOME 50) will not see it for two years. This extension is that change,
ported onto the GNOME 50 screenshot UI, so the area can be set without a
mouse.

## Keys

Open the overlay with Print. It always starts in Selection mode (stock GNOME
restores the last capture type; keyboard use wants a fixed starting point).
GNOME's own keys still work: `S` selection, `C` screen, `W` window, `P` pointer
on/off, `V` record, Enter capture, Esc cancel. In Selection mode:

| Key | Action |
|---|---|
| Arrow | Resize around the centre: Right wider, Left narrower, Up taller, Down shorter, by the step (default 20 px) |
| Alt + Arrow | Move the whole area by the step (default 20 px) |
| Ctrl + (Alt +) Arrow | Same, by the fine step (default 1 px per side) |
| Shift + Arrow | Toggle: that edge (Left, Right, Up, Down) to the screen edge, and back where it was |
| Shift + Alt + Arrow | Move the whole area to the screen edge |
| R | Reset the area to the centre of the primary monitor |

Both sides move by half the step, so the centre stays where it is; the fine
step moves each side by at least 1 px, so Ctrl changes the size by 2 px.
Growing stops at the screen edge on each side and shrinking stops at a single
pixel. Enter captures, Esc cancels, as before.

The `resize-mode` setting switches the arrows to GNOME 51's own behaviour,
`edge`: an arrow moves the nearest edge in that direction, and the edge being
resized follows the last arrow pressed on that axis (Left or Right picks a
horizontal edge, Up or Down a vertical one).

## Settings

Four keys, changed live (no logout):

| Key | Default | Meaning |
|---|---|---|
| `step` | 20 | Pixels per arrow key press |
| `fine-step` | 1 | Pixels per arrow key press with Ctrl held |
| `resize-mode` | `centre` | `centre`: arrows grow and shrink around the centre; `edge`: arrows move the nearest edge |
| `force-selection` | true | Always open the overlay in Selection mode |

Preferences dialog: `gnome-extensions prefs printscreen51@lsp1138.github.io`,
or the Extensions app.

From the terminal, pointing `gsettings` at the installed schema:

```sh
S="--schemadir $HOME/.local/share/gnome-shell/extensions/printscreen51@lsp1138.github.io/schemas"
gsettings $S set org.gnome.shell.extensions.printscreen51 step 20
gsettings $S set org.gnome.shell.extensions.printscreen51 fine-step 1
gsettings $S set org.gnome.shell.extensions.printscreen51 force-selection true
gsettings $S get org.gnome.shell.extensions.printscreen51 step
```

Known limitation, same as GNOME 51: with several monitors the selection can
span monitors, and Shift jumps by the primary monitor's width or height.
To be looked at later.

## Install

```sh
git clone https://github.com/lsp1138/printscreen51
cd printscreen51
./install.sh                 # or: make install
gnome-extensions enable printscreen51@lsp1138.github.io
```

`install.sh` installs a committed revision, never the working tree: `HEAD` by
default, or any ref you name (`./install.sh v0.1`, `./install.sh origin/main`
after a `git fetch`). It copies the files; the repo is never linked into the
extensions directory, so an unfinished edit cannot reach the live shell.

The running shell only learns about new extensions at login, so on Wayland
log out and in once. If `enable` says the extension does not exist, add it
to the list by hand and it is enabled at that login:

```sh
gsettings set org.gnome.shell enabled-extensions \
  "$(gsettings get org.gnome.shell enabled-extensions | sed "s/]$/, 'printscreen51@lsp1138.github.io']/")"
```

## Developing

GNOME Shell on Wayland cannot be restarted in place. Iterate in a nested (GNOME 49+: "devkit")
shell instead, which opens as a window:

```sh
sudo apt install mutter-dev-bin   # the devkit viewer; without it the nested shell has no screen
./install.sh
./test-nested.sh
```

This opens the nested shell as a window and then opens its screenshot
overlay over D-Bus (`open-overlay.py`). Pressing Print inside the window would not do: the host
desktop grabs Print first and shows its own, stock overlay. Errors from the real
session show with:

```sh
journalctl -f -o cat /usr/bin/gnome-shell
```

## Packaging

`make pack` builds the zip that extensions.gnome.org takes at
<https://extensions.gnome.org/upload/>.

## What is not ported

The upstream change also warps the pointer to the edge being resized. That
part is left out on purpose: the port is kept minimal, and the vertical
centre arithmetic in that code looks wrong.

## Credits and licence

The logic is Zoey Ahmed's work in GNOME Shell
[merge request 4013](https://gitlab.gnome.org/GNOME/gnome-shell/-/merge_requests/4013),
reshaped into an extension. GPL-2.0-or-later, see `LICENSE`.
