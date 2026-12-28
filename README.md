# Longbox

A phone app for a personal comic collection: scan comics, see what is missing, and track value from recent sales.

- The app is plain HTML, CSS and JavaScript. No build step.
- `.github/workflows/update.yml` runs every 6 hours. It fetches comic news, new Marvel and DC issues, and issue lists with cover links, then publishes the app to GitHub Pages.
- Add a series: edit `data/my-series.txt`.
- The collection is stored on the phone only. It is never uploaded here.

## Setup
1. Settings > Pages > Source: **GitHub Actions**.
2. Settings > Secrets and variables > Actions > New repository secret: `COMICVINE_KEY`, from https://comicvine.gamespot.com/api (free, personal use).
3. Actions > Update and publish > Run workflow.

Issue data and cover links: [Comic Vine](https://comicvine.gamespot.com). Barcode reading: [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT). Fonts: Bowlby One and Barlow (SIL OFL).
