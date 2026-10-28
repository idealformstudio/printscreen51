UUID = printscreen51@lsp1138.github.io
ZIP = $(UUID).shell-extension.zip
DEST = $(HOME)/.local/share/gnome-shell/extensions/$(UUID)
REF ?= HEAD

.PHONY: pack install uninstall clean

# Zip of the working tree, for uploading to extensions.gnome.org
pack:
	gnome-extensions pack --force --extra-source=LICENSE .

# Install from a committed revision (REF=HEAD by default), see install.sh
install:
	./install.sh $(REF)

uninstall:
	rm -rf "$(DEST)"

clean:
	rm -f $(ZIP)
