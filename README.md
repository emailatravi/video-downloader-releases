# Video Downloader: website and releases

Public home of Video Downloader, the browser extension for Chrome, Edge, Firefox and Safari:

- Website: https://video-downloader.techutil.app/
- Extension: https://video-downloader.techutil.app/extension/ (privacy: `/extension/privacy/`, a
  hand-made page from `legal/extension-privacy.md` in the source repo)
- Terms of Use: https://video-downloader.techutil.app/extension/terms/ (the retired desktop app's: `/terms/`)

This repo holds only the website (served by Cloudflare Pages from `main`, at video-downloader.techutil.app),
the Firefox `.xpi` with `extension/firefox/updates.json`, and the retired desktop app's installers
(attached to [Releases](https://github.com/emailatravi/video-downloader-releases/releases); v0.3.0 was
the last). The source code is not here.

## Notices to desktop-app users

The desktop app (v0.2.x, v0.3.0) reads `config.json` at launch and once a day:
`{ "notices": [ { "id", "text" (plain, at most 200 characters), "link" (on this website only),
"linkText", "minVersion", "maxVersion" } ] }`. It shows the first notice for its version that the
user has not dismissed.

## Publishing the extension's Terms

Set the text's effective date, then `node scripts/build-extension-terms.mjs <path to extension-terms.md>`
writes `extension/terms/index.html` from `legal/extension-terms.md` in the source repo (`--draft` marks the page as a draft and keeps it out of search engines). Raise the text's
`**Version:**` together with `TERMS_VERSION` in the extension; every user is then asked to agree again.

## Publishing a new version of the desktop app's Terms

1. Edit the master copy (`legal/terms-of-use.md` in the app repo) and bump `**Version:**`.
2. `node scripts/build-terms.mjs <path to terms-of-use.md> --date YYYY-MM-DD`
3. Commit `terms.json`, `terms/terms.md` and `terms/index.html` together. The app asks
   users to accept again when `terms.json` shows a higher version.
