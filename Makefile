.PHONY: start local test test-e2e figures

node_modules: package.json package-lock.json
	npm install
	@touch node_modules

# Run the site locally (dev server). Analytics is never added here.
start: node_modules
	env -u ANALYTICS npm run dev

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
