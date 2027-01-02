# Dadhichi

**Discover AI prompts by creator.**

Dadhichi ([dadhichi.works](https://dadhichi.works/)) is a free AI prompt library organized by creator, with an open-source app. Every entry links to its original source.

The web application code is released under the [MIT license](LICENSE). Prompts and workflows keep each creator’s own terms (such as MIT, Apache 2.0, or no license specified on public posts), noted and linked on every entry.

[Explore creators](https://dadhichi.works/creators/) · [Workflow collections](https://dadhichi.works/collections/) · [Cross-creator playbooks](https://dadhichi.works/playbooks/) · [Editorial guides](https://dadhichi.works/guides/) · [Methodology](https://dadhichi.works/about/) · [Report a problem](https://github.com/0xReso/dadhichi-web/issues/new) · [Contribute](CONTRIBUTING.md)

## Browse Dadhichi

Home features six workflows. Choose **Find your problem** to compare creators’ approaches in Playbooks. Some playbooks group related prompts under **Use these together**. Add one prompt or the whole group to open Stack Studio, where you can reorder and export the stack.

Use **Playbooks**, **Creators** or **Library** in the app header. Library includes all prompts, long and short reads, creators, playbooks, study tracks under **For students**, and your Saved Vault. The reader offers Reader, Verbatim and X-Ray. Customize appears for prompts with fillable blanks. Search also opens Trending and Brand Kit. Brand Kit is in the Home footer.

Public pages at `/playbooks/`, `/creators/` and `/prompts/` work without JavaScript. Their Search link opens the app. Footer links lead to `/collections/`, `/guides/` and `/about/` for topic directories, editorial guides and attribution details.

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

The build also renders Home with the app's own components and puts that markup in `index.html`. The app hydrates it in place once the library arrives, so the first paint and the running page must match. Anything that depends on the visitor's browser waits for `useReady()`, and verification fails if an element moves or is replaced.

## Project map

- `src/` contains the React reader, search, exports and styles.
- `public/data/` contains the released catalog and license notices.
- `scripts/` generates creator, workflow, collection, playbook, guide and methodology pages, builds Open Graph cards and runs SEO & release verification.

## Refresh the catalog

Run `node scripts/import-release.mjs <extracted-public-site>` on a reviewed static export with a clean `public/` directory. This replaces the public assets and catalog, skips legacy evidence files and runs `scripts/simplify-catalog.mjs` before writing. The cleanup removes retired material, updates playbooks and study tracks, maps stacks to playbooks and recalculates counts. Run `node scripts/simplify-catalog.mjs` independently to repeat the transformation on the checked-in catalog. A second run should leave the file unchanged.

## Deployments

Pull requests to `main` run the build and browser checks. Pushes to `main` run the same checks and publish the tested files to the existing Cloudflare Pages project `dadhichi`. The deployment checks both custom domains against the build. To redeploy the current revision, run [Test and deploy Dadhichi](https://github.com/0xReso/dadhichi-web/actions/workflows/pages.yml) on `main`.

The GitHub `production` environment only allows the `main` branch. It stores `CLOUDFLARE_ACCOUNT_ID` as a variable and `CLOUDFLARE_API_TOKEN` as a secret. When rotating the token, grant Cloudflare Pages Edit on the hosting account only. The deployment job receives the tested artifact without checking out the repository. Only the publish step receives the Cloudflare token.

For a fork, set `VITE_SITE_URL` and `VITE_PROBLEM_CONTACT` and update `public/_redirects`. The production job is restricted to the upstream repository.

## Obsidian starter vault

[Build an Obsidian wiki with an AI agent](https://dadhichi.works/playbooks/obsidian-ai-agents/) includes five adapted resources alongside the original creator prompts. Open the downloaded folder in both Obsidian and your coding agent. Start with `README.md` and follow the example citation from a generated note to a source. The example uses plain files and requires no community plugins.
