# Video Downloader: website and releases

Public home of the Video Downloader desktop app:

- Website: https://video-downloader.techutil.app/
- Downloads: [Releases](https://github.com/emailatravi/video-downloader-releases/releases)
- Terms of Use: https://video-downloader.techutil.app/terms/

This repo holds only the website (served by Cloudflare Pages from `main`, at video-downloader.techutil.app) and the installers
(attached to Releases). The app's source code is not here.

## Publishing a new version of the Terms

1. Edit the master copy (`legal/terms-of-use.md` in the app repo) and bump `**Version:**`.
2. `node scripts/build-terms.mjs <path to terms-of-use.md> --date YYYY-MM-DD`
3. Commit `terms.json`, `terms/terms.md` and `terms/index.html` together. The app asks
   users to accept again when `terms.json` shows a higher version.
