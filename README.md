# Cookbook

A personal recipe site built with Astro and hosted on Firebase Hosting (free Spark plan). Recipes are Markdown files in `recipes/<slug>/index.md`, publicly readable. The week planner and shopping list need Google sign-in and store data in Firestore, restricted to an allowlist of emails.

## Adding a recipe

In Claude Code, in this repo, say:

```
import https://example.com/some-recipe
```

The `recipe-importer` agent (`.claude/agents/recipe-importer.md`) checks the URL is not already imported, extracts the recipe (JSON-LD first, page text as fallback), keeps the original language and measurements, downloads the images, writes `recipes/<slug>/index.md`, runs `npm run build` to validate it, then commits (`Add recipe: <title>`) and **pushes**. The push to `main` triggers the deploy. It stops without saving anything if it cannot find a real ingredient list and method. It reports every guess it made (course, categories, units, and so on).

## Local development

Requirements: Node >= 22.23.4 (`nvm use` reads `.nvmrc`), and Java 21 for the Firebase emulators (firebase-tools 15 needs it; CI uses 21 too; macOS: `brew install openjdk@21`).

```
npm ci
npm run dev        # dev server
npm test           # unit tests
npm run build      # type check + build into dist/
```

Full local check (also runs the Firestore rules tests and the Playwright end-to-end tests, which need Java and browsers, so CI does not run e2e):

```
npm ci && npm test && npm run test:rules && npm run build && npm run e2e
```

CI runs unit tests and the build on pushes to `main` and on pull requests, and the rules tests on pull requests.

The three sample recipes in `recipes/` can be deleted: the unit tests and the deploy use copies in `tests/fixtures/sample-recipes/`. Only the end-to-end tests (`npm run e2e`) use them, so update or drop `e2e/browse.spec.ts` and `e2e/planner.spec.ts` if you delete them.

## One-time setup

1. **Create the Firebase project** at the Firebase console on the **Spark (free) plan. Never link a billing account.** Without billing, nothing can charge you; usage simply stops at the free limits.
2. **Add a web app** to the project and note its config values.
3. **Enable Google sign-in:** Authentication > Sign-in method > Google.
4. **Create Firestore** (Firestore Database > Create database, production mode). The rules in `firestore.rules` are deployed by CI.
5. **Allowlist yourself:** in Firestore create the collection `allowlist` and add a document whose **id is your exact Google email, all lowercase** (e.g. `you@gmail.com`). Add one document per person who should use the planner. Emails live only in the console, never in this repo.
6. **Authorized domains:** Authentication > Settings > Authorized domains. Your `<project>.web.app` and `<project>.firebaseapp.com` are there by default; add any custom domain.
7. **Set `PUBLIC_FIREBASE_AUTH_DOMAIN` to the Hosting domain** you actually serve the site from (`<project>.web.app`, or your custom domain) rather than the default `*.firebaseapp.com`. Google sign-in uses a redirect flow, and a mismatched auth domain breaks it on mobile Safari (third-party storage blocking). See Firebase's redirect best practices if you use a custom domain.
8. **Deploy credentials:** the deploy needs a service account with **both** of these roles:
   - **Firebase Hosting Admin** (deploys the site)
   - **Firebase Rules Admin** (deploys `firestore.rules`)

   Create it by hand: Google Cloud console (console.cloud.google.com, with your Firebase project selected in the top bar) > IAM & Admin > Service accounts > **Create service account**. Name it e.g. `github-deploy`, grant the two roles above, and finish. Open the new account > **Keys** > Add key > Create new key > **JSON**; a `.json` file downloads. Treat it like a password: don't commit it, and delete the local copy once it is in GitHub (step 9).

   Don't use `firebase init hosting:github` for this: it stores the key under a different secret name (`FIREBASE_SERVICE_ACCOUNT_<PROJECT>`), adds its own duplicate workflows, and grants Hosting roles only. If a deploy log says a permission is missing, also grant **Service Usage Consumer** and **API Keys Viewer**. The **Cloud Firestore API** must be enabled (creating the database in step 4 does this). The workflow deploys the rules before the site, so a missing role fails the run before anything goes live.
9. **GitHub repo settings:** on GitHub open the repo > **Settings** > **Secrets and variables** > **Actions**.
   - **Variables tab** > New repository variable, once for each of the four values below. They come from the web app's config: Firebase console > ⚙ Project settings > **General** > *Your apps* > your web app > **SDK setup and configuration** > *Config*. It shows a `firebaseConfig` object; copy the values without quotes:

     | Variable | `firebaseConfig` field | Looks like |
     |---|---|---|
     | `PUBLIC_FIREBASE_API_KEY` | `apiKey` | `AIzaSy…` (39 characters) |
     | `PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain`, **but see step 7**: use `<project-id>.web.app` (or your custom domain) | `cookbook-5834d.web.app` |
     | `PUBLIC_FIREBASE_PROJECT_ID` | `projectId` | `cookbook-5834d` |
     | `PUBLIC_FIREBASE_APP_ID` | `appId` | `1:123456789:web:abc123…` |

     The other fields (`storageBucket`, `messagingSenderId`, `measurementId`) are not used. These values are public by design (they end up in the site's JavaScript), which is why they are variables, not secrets; the Firestore rules are the real protection. If *Your apps* is empty, add a web app first (step 2; skip "Also set up Firebase Hosting").
   - **Secrets tab** > New repository secret: name `FIREBASE_SERVICE_ACCOUNT`, value = the **entire contents** of the JSON key file from step 8 (open it in a text editor and paste everything, braces included).
   - Do **not** set `PUBLIC_USE_EMULATORS`; the workflows fail if it is set.

   To deploy from your machine instead (`npm run firebase-deploy`), put the same four `PUBLIC_FIREBASE_*` lines in a `.env` file at the repo root (`PUBLIC_FIREBASE_API_KEY=AIzaSy…`, one per line; `.env` is git-ignored). Without it the build has no Firebase config and the planner can't sign in.

The workflows take the project id from the `PUBLIC_FIREBASE_PROJECT_ID` variable, so `.firebaserc` (which names the default project) only matters for local `firebase` commands such as `npm run firebase-deploy`.

## Deploys

- Push to `main`: tests, build, deploy Firestore rules, then deploy to the live site. Pages (URLs ending in `/`, which Hosting enforces with `trailingSlash`), `.html`, `.json` and `.webmanifest` are served with `Cache-Control: no-cache` (so a new recipe shows up right away); hashed assets under `/_astro/` are cached for a year.
- Pull request: tests, build, rules tests, and a preview channel (expires after 7 days). Pull requests from forks skip the preview because they have no secrets.
