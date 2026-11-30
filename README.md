# fairway-previews

Static previews of getfairway.com work in progress, served by GitHub Pages at
https://thomasmester.github.io/fairway-previews/. Every page is `noindex`. Not the production site.

One folder per preview, listed in `index.html`:

| Folder | What | Built from |
|---|---|---|
| `legacy-animaciones/` | Current Webflow design + SEO layer + hero audit console + deal jacket scroll scene | `fairway-seo-checkup` branch `legacy-seo-animaciones` (918f478), `classic/` |

Add a preview (from `fairway-seo-checkup/classic`):

```bash
PAGES_REPO=fairway-previews/<folder> npm run build:pages   # → dist-pages/
# copy dist-pages/ into <folder>/ here (without .nojekyll), add it to index.html, commit, push
```
