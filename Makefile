UUID = printscreen51@lsp1138.github.io
ZIP = $(UUID).shell-extension.zip
DEST = $(HOME)/.local/share/gnome-shell/extensions/$(UUID)

.PHONY: pack install uninstall clean

pack:
	gnome-extensions pack --force --extra-source=LICENSE .

install: pack
	gnome-extensions install --force $(ZIP)

uninstall:
	rm -rf "$(DEST)"

clean:
	rm -f $(ZIP)
