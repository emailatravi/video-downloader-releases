# PartSave – Video Downloader: website and releases

Public home of PartSave – Video Downloader (before version 0.5.0: Video Downloader), the browser extension for Chrome, Edge, Firefox and Safari:

- Website: https://video-downloader.techutil.app/
- Extension: https://video-downloader.techutil.app/extension/ (privacy: `/extension/privacy/`, a
  hand-made page from `legal/extension-privacy.md` in the source repo)
- Terms of Use: https://video-downloader.techutil.app/extension/terms/ (the retired desktop app's: `/terms/`)

This repo holds only the website (served by Cloudflare Pages from `main`, at video-downloader.techutil.app),
the Firefox `.xpi` with `extension/firefox/updates.json`, and the retired desktop app's installers
(attached to [Releases](https://github.com/emailatravi/video-downloader-releases/releases); v0.3.0 was
the last). The source code is not here.

## The home page

When a store approves the extension, replace the browser's "Coming soon" text in `index.html` (its
`data-browser` card) with `<a class="btn btn-primary" href="<store address>">Add to <browser></a>`: `assets/site.js`
then points the main button there for that browser. Also update the note under the main button, `extension/index.html` and
`llms.txt`. The first screen shows five features in turn (`assets/tour.css`, `assets/tour.js`): show only what the released version does. The pictures of the popup are HTML drawn after `extension/src/popup.css` in the source
repo: change them when the popup's design changes.

## Languages

The home page, the extension's page, What's new and the page after removal are in 28 languages. The English pages are written by hand; the others
(`de/`, `ja/` …), the menu of languages, the `hreflang` links and `sitemap.xml` are written by `scripts/build-languages.mjs` from them and
`languages/<path>.json`. Never edit a page under a language's folder.

After a change to an English page:

1. `node scripts/build-languages.mjs --texts` writes the pages' texts to `languages/en.json`; the diff shows what is new.
2. Put each new text's translation into every `languages/<path>.json`. Version numbers are `{1}`, so a release alone needs no translating.
3. `node scripts/build-languages.mjs` writes the pages. It stops at a text without a translation. `--check` before a push says whether all are current.

Nobody is redirected: a visitor whose browser prefers another language sees one line with a link. The Terms of Use and the Privacy Policy are in
English only. No native speaker has checked the translations.

## Notices to desktop-app users

The desktop app (v0.2.x, v0.3.0) reads `config.json` at launch and once a day:
`{ "notices": [ { "id", "text" (plain, at most 200 characters), "link" (on this website only),
"linkText", "minVersion", "maxVersion" } ] }`. It shows the first notice for its version that the
user has not dismissed.

## Publishing the extension's Terms

Set the text's effective date, then `node scripts/build-extension-terms.mjs <path to extension-terms.md>`
writes `extension/terms/index.html` from `legal/extension-terms.md` in the source repo (`--draft` marks the page as a draft and keeps it out of search engines;
`--date-later` shows "[set on release day]" in place of the date: never push such a page). Raise the text's
`**Version:**` together with `TERMS_VERSION` in the extension; every user is then asked to agree again.

## Publishing a new version of the desktop app's Terms

1. Edit the master copy (`legal/terms-of-use.md` in the app repo) and bump `**Version:**`.
2. `node scripts/build-terms.mjs <path to terms-of-use.md> --date YYYY-MM-DD`
3. Commit `terms.json`, `terms/terms.md` and `terms/index.html` together. The app asks
   users to accept again when `terms.json` shows a higher version.
