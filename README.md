# combgrid.com

The website of [CombGrid](https://github.com/soltaek/comb-grid). Static files on GitHub Pages: no server, no database, no tracking.

```
npm ci
npm run dev     # http://localhost:8110, rebuilt on every page load
npm test
npm run build   # writes dist/
```

| Path | What |
|---|---|
| `src/template.html` | the page; `{{key}}` is filled in from the language file |
| `src/i18n/*.js` | one file per language, with the sample data of the demos |
| `src/site.js` | the demos and buttons |
| `build.mjs` | writes one page per language: `/` (English), `/ko/`, `/zh/` |

## Add a language

1. Copy `src/i18n/en.js` to `src/i18n/<code>.js` and translate the values.
2. Add the code to `LANGS` in `build.mjs`.
3. Run `npm test`. It reports missing or extra keys.

The grid itself needs the language too ([Languages](https://github.com/soltaek/comb-grid#languages)); without it the demos fall back to English.

## Update the grid

`npm install comb-grid@<version> --save-exact`, set `NPM_VERSION` in `build.mjs` to the same version, then `npm test` and look at the page. The files get a new folder (`assets/grid-<version>/`), so browsers never mix versions.

The demos can run a build that is not on npm yet. In the [comb-grid](https://github.com/soltaek/comb-grid) repository run `npm run package`, set the version in `package/latest/package.json` to `<version>-gh.<commit>`, and run `npm pack` there. Put the file in `vendor/` and install it with `npm install ./vendor/<file>.tgz`. Leave `NPM_VERSION` at the published version: the code samples load the grid from npm.

MIT © SolTaek Inc.
