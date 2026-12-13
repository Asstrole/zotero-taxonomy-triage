# Build:   make
# Install: make install PROFILE=~/.zotero/zotero/<profile>.default
PROFILE ?= $(ZOTERO_PROFILE)

.PHONY: all build install clean

all: build

build:
	python3 build.py

install:
	python3 build.py --install "$(PROFILE)"

clean:
	rm -f zotero-taxonomy-triage.xpi
