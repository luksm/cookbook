# Cookbook

A personal recipe site built with Astro and hosted on Firebase Hosting (free Spark plan). Recipes are Markdown files in `recipes/<slug>/index.md`, publicly readable. The week planner and shopping list need Google sign-in and store data in Firestore, restricted to an allowlist of emails.

## Adding a recipe

In Claude Code, in this repo, say:

```
import https://example.com/some-recipe
```

The `recipe-importer` agent (`.claude/agents/recipe-importer.md`) checks the URL is not already imported, extracts the recipe (JSON-LD first, page text as fallback), keeps the original language and measurements, downloads the images, writes `recipes/<slug>/index.md`, runs `npm run build` to validate it, then commits (`Add recipe: <title>`) and **pushes**. The push to `main` triggers the deploy. It stops without saving anything if it cannot find a real ingredient list and method. It reports every guess it made (course, categories, units, and so on).

## Local development

Requirements: Node >= 22.23.4 (`nvm use` reads `.nvmrc`), and Java >= 11 for the Firestore emulator (macOS: `brew install openjdk@21`).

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

CI runs unit tests and the build on every push and pull request, and the rules tests on pull requests.

## One-time setup

1. **Create the Firebase project** at the Firebase console on the **Spark (free) plan. Never link a billing account.** Without billing, nothing can charge you; usage simply stops at the free limits.
2. **Add a web app** to the project and note its config values.
3. **Enable Google sign-in:** Authentication > Sign-in method > Google.
4. **Create Firestore** (Firestore Database > Create database, production mode). The rules in `firestore.rules` are deployed by CI.
5. **Allowlist yourself:** in Firestore create the collection `allowlist` and add a document whose **id is your exact Google email, all lowercase** (e.g. `you@gmail.com`). Add one document per person who should use the planner. Emails live only in the console, never in this repo.
6. **Authorized domains:** Authentication > Settings > Authorized domains. Your `<project>.web.app` and `<project>.firebaseapp.com` are there by default; add any custom domain.
7. **Set `PUBLIC_FIREBASE_AUTH_DOMAIN` to the Hosting domain** you actually serve the site from (`<project>.web.app`, or your custom domain) rather than the default `*.firebaseapp.com`. Google sign-in uses a redirect flow, and a mismatched auth domain breaks it on mobile Safari (third-party storage blocking). See Firebase's redirect best practices if you use a custom domain.
8. **Deploy credentials:** create a service account with the roles Firebase Hosting Admin and Firebase Rules Admin (or run `firebase init hosting:github`, which creates one), download its JSON key.
9. **GitHub repo settings** > Secrets and variables > Actions:
   - Variables: `PUBLIC_FIREBASE_API_KEY`, `PUBLIC_FIREBASE_AUTH_DOMAIN`, `PUBLIC_FIREBASE_PROJECT_ID`, `PUBLIC_FIREBASE_APP_ID` (the web config is public by design; the Firestore rules are the real protection).
   - Secret: `FIREBASE_SERVICE_ACCOUNT` (the full JSON key).
   - Do **not** set `PUBLIC_USE_EMULATORS`; the workflows fail if it is set.

The workflows take the project id from the `PUBLIC_FIREBASE_PROJECT_ID` variable, so the placeholder in `.firebaserc` (`cookbook-REPLACE`) only matters for local `firebase` commands. Change it to your project id if you use them.

## Deploys

- Push to `main`: tests, build, deploy to the live site, deploy Firestore rules.
- Pull request: tests, build, rules tests, and a preview channel (expires after 7 days). Pull requests from forks skip the preview because they have no secrets.
