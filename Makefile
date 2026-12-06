.PHONY: start leaderboard local test test-e2e figures share-pictures sync

# CONTENT is the authoring bundle courses/ is exported from. Set it in
# local.mk (gitignored) or on the command line.
-include local.mk

node_modules: package.json package-lock.json
	npm install
	@touch node_modules

# Run the site locally (dev server). Analytics is never added here.
start leaderboard: export REPKA_PREVIEW_LEVEL := $(value LEVEL)
start: node_modules
	env -u ANALYTICS npm run dev

leaderboard: node_modules
	bash scripts/leaderboard-local.sh

local: export REPKA_LOCAL_COURSE := $(value COURSE)
local: export REPKA_LOCAL_PROGRESS := $(value PROGRESS)
local: node_modules
	npm run local -- "$$REPKA_LOCAL_COURSE" "$$REPKA_LOCAL_PROGRESS"

test: node_modules
	npm test

# The built site in a real browser. The first run needs the browsers:
# npx playwright install chromium webkit
test-e2e: node_modules
	npm run test:e2e

# Draw a pack's figures from courses/packs/<pack>/figures/ into its images/.
# CHECK=1 writes nothing and fails when a picture differs from its drawing.
PACK ?= math-olympiad-2
figures: node_modules
	node scripts/figures/render.mjs $(PACK) $(if $(CHECK),--check)

# Draw the pictures of shared links: the site's and one for each course, into
# public/. Only the missing and the stale ones are drawn; ALL=1 draws them all.
# Run it after a course is added or renamed, or its cover or grades change.
share-pictures: node_modules
	node scripts/share-pictures/draw.mjs $(if $(ALL),--all)

# Replace courses/ with a fresh export of CONTENT (scripts/export-content.mjs).
# Stops when courses/ has uncommitted edits that the export would overwrite:
# make those edits in CONTENT instead. Review and commit the result as usual.
sync: node_modules
	@test -n "$(CONTENT)" || { echo "sync: set CONTENT=<bundle> or put it in local.mk" >&2; exit 2; }
	@set -e; rm -rf .content-export; trap 'rm -rf .content-export' EXIT; \
	node scripts/export-content.mjs "$(CONTENT)" .content-export; \
	if diff -r -q .content-export courses >/dev/null; then echo "courses/ is up to date"; exit 0; fi; \
	lost=$$(git status --porcelain --untracked-files=all -- courses | cut -c4- | while read -r f; do \
	  e=".content-export/$${f#courses/}"; \
	  if [ -e "$$f" ] || [ -e "$$e" ]; then cmp -s "$$f" "$$e" || echo "  $$f"; fi; \
	done); \
	if [ -n "$$lost" ]; then \
	  printf 'sync: these uncommitted edits in courses/ are not in the export:\n%s\n' "$$lost" >&2; exit 1; \
	fi; \
	rsync -a --delete .content-export/ courses/; \
	git status --short -- courses
