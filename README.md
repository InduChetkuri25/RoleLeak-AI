# RoleLeak AI

[Open the live demo](https://induchetkuri25.github.io/RoleLeak-AI/)

RoleLeak AI is a local authorization studio for a fictional multi-tenant workspace. It evaluates structured policies, displays decision traces and a permission matrix, checks expected access contracts, and stores policy revisions and check evidence in SQLite.

## Run locally

Use Node.js 24 or newer.

```sh
npm ci
npm run build
npm start
```

The app listens on port 3000. Use `PORT` to change it, `HOST=127.0.0.1` to restrict access to the local machine, and `ROLELEAK_DB` to select a database file. The default database is `data/roleleak.sqlite` and is created and seeded automatically. Keep that file and its SQLite sidecars together while the app is running.

This build is a single-workspace demonstration intended for an owner-only environment. Use fictional data. The checks are in-process evaluations of fixed access contracts and do not send requests to external systems.

## Development checks

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

To use an installed Chromium, set `ROLELEAK_CHROMIUM` to its executable instead of downloading a browser. The browser tests start a separate in-memory API on port 3210. The Vite development server on port 3000 expects the API on port 3001. Start the API with `PORT=3001 HOST=127.0.0.1 npm start` before running `npm run dev`.

## Try a policy revision

Open **Policy studio**, enable the tenant condition on **Analyst report exports**, and enable the ownership condition on **Editors manage invoices**. Save a new version and run the policy checks again. The seeded run records 14 of 16 passing checks. The two changes bring the local suite to 16 passing checks while preserving the earlier policy version and run in SQLite.


## GitHub Pages demo

Run `npm run build:pages` to produce a static edition in `dist-pages/`. It runs the same policy engine against the fictional workspace directly in the browser. Policy versions and checks are stored per browser. The server edition uses SQLite for shared persistence.
