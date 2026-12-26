# Dadhichi

Dadhichi is an open-source web app for finding AI prompts, agent skills and developer workflows by task. Read the source, compare approaches and export a stack for your editor.

[Open the library](https://dadhichi.works/) · [Report a problem](https://github.com/0xReso/dadhichi-web/issues/new) · [Contribute](CONTRIBUTING.md)

## Help improve the library

[Suggest a workflow](https://github.com/0xReso/dadhichi-web/issues/new) with a link to the original, the creator’s name and the task it helped you finish. Include the license if you know it. For code changes, see the [contribution guide](CONTRIBUTING.md).

## Run locally

Use Node.js 24 and npm. The public catalog and assets are included. No account, API key or backend is required.

```sh
npm ci
npm run dev
```

## Check a release

```sh
npm run build
npm run verify
```

The build runs catalog integrity tests and TypeScript before Vite produces the static site in `dist/`. Verification uses installed Google Chrome for desktop and mobile checks. Use `npm run preview` to browse the result.

## Project map

- `src/` contains the React reader, search, exports and styles.
- `public/data/` contains the released catalog, evidence and notices.
- `scripts/` generates discovery pages and checks the release.

Version 1.0.0 was uploaded directly from a clean build. For Git integration use the repository root, build command `npm run build`, output directory `dist` and production branch `main`. For a fork, set `VITE_SITE_URL` and `VITE_PROBLEM_CONTACT` and update `public/_redirects`.

## License

The application code uses the [MIT license](LICENSE). Catalog entries, evidence, images, trademarks and fonts retain their respective terms. Follow the source and license links on each entry. See [notices](public/data/notices), [licenses](public/licenses) and [font licenses](public/fonts).
