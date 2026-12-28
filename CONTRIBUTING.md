# Contributing

Create a branch from main, run `npm ci` with Node 24 and open a focused pull request. Include the problem, a reproduction and the checks you ran. For interface changes include narrow and wide screenshots.

Run `npm run build` and `npm run verify` before submitting. Include a regression test for bug fixes. Keep credentials, unpublished drafts and personal data out of issues and commits.

For catalog suggestions include the original source URL, author and redistribution terms. Submit links alone when permission is unclear. Catalog changes start in the source library. Maintainers build the public export and run `node scripts/sync_release.mjs` there to regenerate the catalog, assets and lock together. Direct edits to `public/data/library.json` fail the catalog lock test. Inspect the diff, check notices and rebuild before merging. Application code changes go through normal pull requests.
