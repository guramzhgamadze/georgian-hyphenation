\# Changelog

## [Unreleased] - Syllable rules (Python & JavaScript)

### Fixed

- **Harmonic clusters are never split.** ცხ, თხ, ფხ, ჩხ, ტყ, წყ, ჭყ, პყ, ბღ, დღ, ძღ, ჯღ, ზღ, ჟღ are each one sound. Most were missing from the clusters kept together, so the default break cut them: `მაც-ხო-ვა-რი`, `სიტ-ყვა`, `ოთ-ხშა-ბა-თი` are now `მა-ცხო-ვა-რი`, `სი-ტყვა`, `ოთხ-შა-ბა-თი`.
- **Seven pairs no Georgian word begins with** (თღ, ტპ, შპ, ცლ, რლ, ღლ, რმ) are no longer kept together as a syllable's opening: `ჯვა-რმა` → `ჯვარ-მა`. Counted over 209,000 word forms of Old and modern Georgian text.
- **Old Georgian letters** ჱ ჲ ჳ ჴ ჵ ჶ ჷ ჸ ჹ ჺ (U+10F1–U+10FA) are part of the word, and ჱ, ჳ are vowels: `ის-რაჱლი-სა` → `ის-რა-ჱ-ლი-სა`.
- **Old Georgian's consonantal უ** (the w of ჩუენ, ქუე, თუალ) stays with the next vowel: `ჩუ-ენ-თა` → `ჩუენ-თა`, `ქუ-ე-ყა-ნა` → `ქუე-ყა-ნა`.

### Added

- **Verbal prefixes**: after გა-, და-, შე-, მო-, მი-, წა-, ჩა- and the compound prefixes (გამო-, შემო-, გარდა-, შთა-, ...), the consonants that follow open the next syllable: `დაბ-ნე-ლე-ბუ-ლი` → `და-ბნე-ლე-ბუ-ლი`, `დარ-ჩე-ბა` → `და-რჩე-ბა`. Prefixes ending in a consonant (გან-, გარ-, წარ-) and the pronouns მის, შენ are not mistaken for them.
- **Case endings and postpositions** (-ში, -თა, -თან, -თვის, -გან, -დან, -ზე, -მდე, ...) part from a stem ending in a consonant: `სახ-ლში` → `სახლ-ში`, `მად-ლთა` → `მადლ-თა`.

Across 208,000 distinct words, 81% hyphenate as before. The API and options are unchanged.

## [Demo Site] - 2026-07-22

### Fixed

- The GitHub Pages demo (`docs/index.html`) now loads the v2.3.0 engine and dictionary **from the repository itself** instead of a jsDelivr CDN pinned to 2.2.7 — it always matches the published source and picks up the punctuation/compound fixes. Repaired a `words is not defined` error thrown on every hyphenate click, removed baked-in Cloudflare artifacts (a `/cdn-cgi/` script and an email-protection link that rendered as "[email protected]" on GitHub Pages), and refreshed all version labels (dictionary count now reported live instead of the hardcoded "148 words").

## [Word Add-in 2.3.0] - 2026-07-22

### Fixed (after real-Word testing)

- **`GeneralException` on documents containing fields/TOC (smart pass v3)**: the smart-pass rewrite had dropped the old protective skip for paragraphs containing fields (`w:fldChar` — TOC entries, page references), content controls, tracked changes, permissions and custom XML; writing OOXML over such paragraphs throws, and the failure escaped per-paragraph error handling via the chunk write-flush. `checkProblematicOOXMLElements()` is now called for every paragraph again (such paragraphs are skipped and counted in the summary line), and a rejected chunk write-flush retries each write individually, highlighting only the failing paragraph. Reproduced and verified end-to-end in real Word on a 583-paragraph document with 144 field characters: previously crashed in 2 s, now completes with 46 field paragraphs skipped and 403 written.

- **`GeneralException` on full-document hyphenation**: OOXML reads were batched 10 per sync; each paragraph's `getOoxml()` returns a full package with embedded styles, and large documents exceeded the host payload limit. Reads are now one per round-trip inside per-paragraph error handling, so a single bad paragraph is logged + highlighted instead of aborting the run.
- **Selection hyphenation toggling (remove on first click, re-add on second)**: real Word splits words across multiple runs (spell-check markers, revision ids), so after stripping, the in-memory re-hyphenation saw 2–3-letter fragments and produced nothing. The removal pass now deletes `w:proofErr` markers and merges consecutive same-formatting runs before merging text fragments — verified against Word-realistic multi-run OOXML (correct re-hyphenation on first pass, no-op on second, formatting boundaries preserved).

### Changed (performance)

- Applied Microsoft's documented Office.js optimizations: paragraph texts are loaded with one collection-level `load("text")` (one round-trip instead of two with 583 queued commands); OOXML reads go in small batches of 4 per sync with automatic per-paragraph fallback if the host rejects the payload; and range proxies are released with `untrack()` after use (documented as "a noticeable performance benefit when using large numbers of proxy objects").
- **Document/selection hyphenation is now a single smart pass** instead of the old two-pass "remove everything, then re-add everything". Per paragraph: the removal step runs only if the paragraph actually contains hyphens; strip-and-reapply is computed in memory; and the document is written back only when the resulting hyphenation differs from the current state (position-exact comparison). Wrong hyphenation still gets corrected; already-correct paragraphs are untouched — re-running on a fully hyphenated document performs zero writes. OOXML reads are batched per chunk, cutting sync round-trips roughly 20×.
- The removal pass now merges adjacent text fragments left behind by removed soft hyphens, so re-hyphenation always sees whole words (the old flow depended on a Word write+read round-trip for this).

### Fixed

- Error-paragraph highlighting now uses the capitalized highlight-color names Microsoft documents for Office Desktop (`"Yellow"`, `"Red"`) instead of lowercase, so it maps to the intended color reliably. Clear highlighting ("მარკირების მოშორება") was already correct — it sets `body.font.highlightColor = null`, the documented way to remove highlight.

### Added

- **Remove hyphenation** — two new buttons: "დამარცვლის მოშორება" (strip soft hyphens from the whole document) and "მონიშნული ტექსტიდან დამარცვლის მოშორება" (from the selection only). Both reuse the existing OOXML removal pass, so `<w:softHyphen/>` elements and stray U+00AD characters are cleared without re-hyphenating.

### Changed

- **No more CDN dependency.** The add-in previously fetched the dictionary from jsDelivr (`georgian-hyphenation@2.2.7`) at runtime and carried a hand-maintained copy of the algorithm. It now loads the same generated v2.3.0 engine + dictionary as the browser extensions (`georgian-hyphenator.js` + `dictionary.js`), served same-origin from GitHub Pages. The `cdn.jsdelivr.net` AppDomain was removed from the manifest. (An Office add-in is still a hosted web app — Office.js and the Fabric CSS load from Microsoft as required — but the one avoidable third-party dependency is gone.)
- The engine is now generated by `browser-extension-shared/build.mjs`, so the add-in, both extensions, and the npm package share one algorithm instead of four divergent copies.

### Removed

- Dead Outlook boilerplate (`src/commands/commands.js` + `commands.html`) left over from the Yeoman generator — it used the mailbox API that doesn't exist in Word and was never referenced by the manifest.
- ~125 lines of developer diagnostics in the Pass-2 error path (per-property probing with a `context.sync()` each, full OOXML dumps) collapsed to a concise error log. The two-pass OOXML engine and the problem-paragraph highlighting are unchanged.

## [Browser Extensions 2.3.0] - 2026-07-22

### Changed

- **Fully offline.** The v2.3.0 hybrid engine and the 142-word exception dictionary are now bundled inside each extension (`js/georgian-hyphenator.js` + `js/dictionary.js`); previously the dictionary was fetched from a jsDelivr CDN at runtime. No external requests.
- **One shared codebase.** Chrome and Firefox now build from a single source in `browser-extension-shared/` via `build.mjs` (generates the engine + dictionary from the npm package and assembles both browser folders). The two content scripts had drifted apart; they are now identical.
- **Firefox migrated Manifest V2 → V3** (background `scripts`, `action`); Chrome remains MV3 (service worker). Permissions trimmed to `storage` + `<all_urls>` host access; the redundant background re-injection and `scripting`/`tabs` permissions were removed (content scripts are declared in the manifest).

### Fixed

- Punctuation is preserved around dictionary words, and compound-word hyphens are respected (v2.3.0 engine).
- Processed state is tracked per text node, so dynamically added content inside an already-processed container is hyphenated.

### Removed

- The fragile Facebook character-span redistribution hack (a source of the very visible-dash problem it tried to work around) and the per-page `console.log` debug output.

## [Browser Extensions 2.2.8] - 2026-07-22

### Fixed

- **Visible soft-hyphen dashes inside words.** Some display/decorative webfonts incorrectly render the soft hyphen (U+00AD) as a visible dash instead of hiding it except at line breaks, which showed up as dashes scattered through headings and large text.
  - **Chrome**: `shouldSkipElement` now skips headings (`h1`–`h6`), structural chrome (`header`/`footer`/`aside`/`nav`), `role="heading"`, and any element with computed `font-size > 20px` — matching the Firefox build, which already had these guards. Previously Chrome hyphenated headings and display text.
  - **Firefox**: already skipped these (this bump republishes the fix for anyone still on an older installed build).

Note: on a site whose font maps U+00AD to a visible glyph on *normal-sized* body text, the extension cannot detect that from the outside — use the per-site on/off toggle there. The bundled engine (v2.2.7) and CDN-loaded dictionary are unchanged in this release; modernizing them to the local v2.3.0 engine is tracked separately.

## [WordPress Plugin 3.0.0] - 2026-07-21

### Changed

- **Complete rebuild for the WordPress.org directory.** The v2.3.0 engine and the exception dictionary are now bundled inside the plugin and served locally — previously both were fetched from jsDelivr at runtime (a wp.org guideline violation and a single point of failure).
- Proper plugin scaffold: `includes/` classes, `readme.txt`, `uninstall.php`, assets enqueued via the WordPress API (`wp_enqueue_script` with defer, `wp_add_inline_script` for config) instead of an inline footer `<script>`.
- New `geohyph_` prefix and a single `geohyph_options` array (Settings API with sanitize callback); pre-3.0 `gh_*` options migrate automatically on first load and are deleted.
- Settings screen moved to **Settings → Georgian Hyphenation**; admin styles enqueued, i18n-ready English source strings.

### Fixed

- Dynamically added content inside already-processed containers is now hyphenated (processed state tracked per text node, not per container).
- Headings (h1–h6) are skipped by default via a new "Skip headings" toggle — some display webfonts draw the soft hyphen (U+00AD) as a visible dash inside heading words. The Elementor Heading preset (now off by default) overrides the skip when enabled.
- Code blocks (`code`/`pre`), forms, and `contenteditable` regions are skipped.
- Justification applied via the `geohyph-justify` CSS class instead of inline styles.
- The plugin stands aside in the Elementor editor/preview and the Customizer.

## [2.3.0] - 2026-07-21

### Fixed

- **npm (CommonJS)**: `require('georgian-hyphenation')` crashed with `SyntaxError` — `index.cjs` was an ES module copy. It is now a real CommonJS build (`module.exports`).
- **npm (Node.js)**: the bundled dictionary silently failed to load on Node 22+ — the removed `assert { type: 'json' }` import syntax was replaced with a plain `fs` read resolved via `import.meta.url`.
- **npm (browser)**: the dictionary URL is no longer hard-coded to one version; it resolves relative to the module (`import.meta.url`), so CDN users always get the matching dictionary.
- **PyPI**: the exception dictionary was missing from published wheels (`package_data` pointed outside the package). It now ships inside `georgian_hyphenation/data/` and is loaded via `importlib.resources`.
- **Both**: dictionary hits no longer drop surrounding punctuation (`hyphenate('კომპიუტერი,')` keeps the comma).
- **Both**: the algorithm no longer inserts a break directly next to an existing compound-word hyphen (`მაგ-რამ` no longer becomes `მაგ­-რამ`).
- **JS**: `hyphenateHTML()` no longer corrupts skipped content containing `$&`-style sequences; custom hyphen characters with regex meaning (`*`, `|`, …) are escaped correctly; `unhyphenate()` with hyphen char `'-'` no longer strips compound-word hyphens (matches Python).

### Added

- TypeScript declarations (`index.d.ts` / `index.d.cts`) with proper dual-package `exports`.
- `loadDefaultLibrary(source)` optional argument (custom URL or file path) in the JS builds.
- `setDebug()` / `debug` option; successful dictionary loads are silent by default (Python uses the standard `logging` module).

### Changed

- Version strings removed from log messages and file headers; `package.json` / `__init__.py` are the single source of truth.
- Python packaging consolidated into `pyproject.toml` (`setup.py` removed).



\## \[1.0.1] - 2025-01-15



\### Fixed

\- Fixed method names to match documentation

\- `getSyllables()` now works correctly

\- Improved consistency across Python and JavaScript APIs



\## \[1.0.0] - 2025-01-14



\### Added

\- Initial release on PyPI

\- Georgian hyphenation algorithm

\- Python and JavaScript support

\- TeX patterns generator

\- Hunspell dictionary generator

