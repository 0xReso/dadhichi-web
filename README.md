# Dadhichi

**Learn how exceptional creators work with AI.**

Dadhichi ([dadhichi.works](https://dadhichi.works/)) is an open-source, creator-first AI workflow discovery platform. Explore curated, source-attributed prompts, workflows and techniques from developers, designers, researchers and founders—collected in one place, with direct links to original sources and licenses.

[Explore creators](https://dadhichi.works/creators/) · [Workflow collections](https://dadhichi.works/collections/) · [Cross-creator playbooks](https://dadhichi.works/playbooks/) · [Editorial guides](https://dadhichi.works/guides/) · [Methodology](https://dadhichi.works/about/) · [Report a problem](https://github.com/0xReso/dadhichi-web/issues/new) · [Contribute](CONTRIBUTING.md)

## Help improve the library

[Suggest a creator workflow](https://github.com/0xReso/dadhichi-web/issues/new) with a link to the original public source, the creator’s name and handle, and the task it helped you finish. Include the license if you know it. For code changes, see the [contribution guide](CONTRIBUTING.md).

## Run locally

Use Node.js 24 and npm. The public catalog and assets are included. No account, API key or backend is required.

```sh
npm ci
npm run dev
```

## Check a release

```sh
npm run build
npm run seo:check
npm run verify
```

The build runs catalog integrity tests and TypeScript before Vite produces the static site in `dist/`. `npm run seo:check` validates metadata, structured data, crawlability, attribution and HTTP responses across all generated routes. Verification uses installed Google Chrome for desktop and mobile checks. Use `npm run preview` to browse the result.

## Project map

- `src/` contains the React reader, search, exports and styles.
- `public/data/` contains the released catalog, evidence and notices.
- `scripts/` generates creator, workflow, collection, playbook, guide and methodology pages, builds Open Graph cards and runs SEO & release verification.

## Deployments

Pull requests to `main` run the build and browser checks. Pushes to `main` run the same checks and publish the tested files to the existing Cloudflare Pages project `dadhichi`. The deployment checks both custom domains against the build. To redeploy the current revision, run [Test and deploy Dadhichi](https://github.com/0xReso/dadhichi-web/actions/workflows/pages.yml) on `main`.

The GitHub `production` environment only allows the `main` branch. It stores `CLOUDFLARE_ACCOUNT_ID` as a variable and `CLOUDFLARE_API_TOKEN` as a secret. When rotating the token, grant Cloudflare Pages Edit on the hosting account only. The deployment job receives the tested artifact without checking out the repository. Only the publish step receives the Cloudflare token.

For a fork, set `VITE_SITE_URL` and `VITE_PROBLEM_CONTACT` and update `public/_redirects`. The production job is restricted to the upstream repository.
