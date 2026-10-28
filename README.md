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
| Arrow | Resize: move the nearest edge in that direction by 5 px |
| Shift + Arrow | Move the whole area by 5 px |
| Ctrl + (Shift +) Arrow | Same, 1 px steps |
| Alt + (Shift +) Arrow | Same, all the way to the screen edge |
| R | Reset the area to the centre of the primary monitor |

GNOME 51 itself uses Alt to move and Shift for the edge. This extension swaps
them (Shift is the easier key to hold); the two masks at the top of
`extension.js` switch it back.

The edge being resized follows the last arrow pressed on that axis: Left or
Right picks a horizontal edge, Up or Down a vertical one. Enter captures,
Esc cancels, as before.

## Install

```sh
git clone https://github.com/lsp1138/printscreen51
cd printscreen51
make install
gnome-extensions enable printscreen51@lsp1138.github.io
```

Without `make`, the two commands behind `make install` are:

```sh
gnome-extensions pack --force --extra-source=LICENSE .
gnome-extensions install --force printscreen51@lsp1138.github.io.shell-extension.zip
```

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
make install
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
