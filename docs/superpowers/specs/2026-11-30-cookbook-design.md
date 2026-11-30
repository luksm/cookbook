# Cookbook — Design

Date: 2026-11-30 · Status: draft, awaiting owner approval

## Intent

A personal cookbook website. Every recipe is a markdown file in a git repo on GitHub, so the collection is plain text the owner fully controls. The site makes recipes easy to browse and filter, suggests what goes well together, and lets the owner plan the week's meals. New recipes come in by giving a Claude Code agent a URL. The site should feel like a hand-made recipe notebook, in light and dark versions.

## Goals

- Browse recipes in a clean, simple layout with photos.
- Filter by **ingredients**, **time to cook** and **categories**.
- **Pairing suggestions** on each recipe.
- A **week planner**, available only to signed-in, allowed Google accounts.
- **Import from a URL** with a Claude Code agent that writes the markdown, saves the photos, checks them, commits and pushes.
- **Light and dark** themes, both with a hand-made notebook feel.
- **Shopping list** made from the week's plan.
- Recipes in **English or Portuguese**, kept in their original language, with original measurements and a **convert to grams** button.
- **Free to run.**

## Non-goals (for now)

- Editing recipes in the browser. Recipes change through git (by the agent or by hand).
- Ratings, comments, nutrition data, scaling servings.
- Translating recipes. They stay in the language they were written in.
- Importing from anything other than a URL (no files, app exports or photos of cards).
- Offline / installable app.
- Hiding the recipes. They are public on purpose (owner's decision).

## Anti-goals (would count as failure even if it works)

- Recipe pages that read like recipe blogs: walls of text before the ingredients, clutter.
- An import that quietly saves wrong or incomplete data. A bad import must fail loudly.
- Anything that can run up a bill.
- A "notebook" look that hurts readability, such as unreadable handwriting fonts in body text or low contrast in dark mode.

## Constraints

- All content is markdown plus images in the git repo. Firebase holds only the planner data.
- Firebase **Spark (free) plan**, with no billing account linked, so it is impossible to be charged. Firebase Storage needs the paid plan, so **images live in git**.
- Must work well on a phone in the kitchen as well as on a laptop (my call).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **Astro** static site, content collections with schema validation, small client-side scripts for the interactive parts, deployed to **Firebase Hosting** by a **GitHub Action** | Fast pages and validated recipe data. Costs a build step and dependencies. |
| B | Eleventy static site | Fewer dependencies, but no built-in data validation, and all interactive parts are hand-written. |
| C | One page that fetches markdown from GitHub at runtime | No build, but slow on phones as the collection grows, and images and filtering get clumsy. |

The owner chose **A, with the repo on GitHub**.

## Decided by the owner

- Google sign-in as the gate. Planner stored in Firebase (Firestore), at no cost.
- Recipes are publicly readable. Only the planner needs sign-in.
- Astro + GitHub.
- Planner has breakfast, lunch and dinner. The shopping list is in scope.
- Measurements stay as in the original recipe, with a button to convert to grams.
- Recipes can be in English or Portuguese.
- The agent handles URLs only.

## Design

### Repository layout

```
recipes/<slug>/index.md        one folder per recipe
recipes/<slug>/hero.webp       main photo (+ optional step-1.webp …)
src/                           Astro site
.claude/agents/recipe-importer.md
scripts/                       helper scripts used by the agent (image download/resize, validation)
firebase.json, firestore.rules
.github/workflows/deploy.yml
```

### Recipe format

YAML front-matter for everything the site filters or computes on. Markdown body for the method.

```yaml
---
title: Lemon Garlic Roast Chicken
description: One-line summary.
image: hero.webp
source: https://example.com/original-recipe   # attribution; also used to detect duplicates
lang: en                # en | pt (language the recipe is written in)
added: 2026-11-30
course: main            # one of: breakfast, starter, main, side, salad, soup, dessert, baking, drink, snack, sauce
categories: [chicken, weeknight, oven]
cuisine: french
tags: [gluten-free]
prepMinutes: 15
cookMinutes: 60
servings: 4
ingredients:
  - { item: chicken, qty: 1, unit: whole, text: "1 whole chicken (about 1.5 kg)" }
  - { item: garlic, qty: 6, unit: clove, text: "6 cloves garlic, minced" }
  - { item: flour, qty: 0.5, unit: cup, text: "1/2 cup all-purpose flour" }
  - { item: lemon, qty: 1, text: "1 lemon" }
main: chicken           # optional main ingredient, used by pairing
pairsWith: [crispy-smashed-potatoes]   # optional explicit pairings (slugs)
---

## Method
1. …

## Notes
…
```

- `text` is the ingredient line **exactly as the recipe wrote it, in the recipe's language**. That is what the page shows.
- `item` is a **canonical ingredient name in English**: lowercase, singular, no brand or prep words ("garlic", not "3 cloves minced garlic"). This is the case for Portuguese recipes too ("6 dentes de alho" → `item: garlic`), so one ingredient filter and one shopping list work across both languages. *(My call.)*
- `qty` + `unit` are the structured amount, using a fixed list of English unit codes (g, kg, ml, l, tsp, tbsp, cup, oz, lb, fl-oz, clove, whole, pinch, …). The gram conversion and the shopping list use them. They are left out when the recipe gives no amount ("salt to taste").
- Astro validates this schema at build time. A recipe that doesn't match fails the build, and the agent runs this check before committing.

### Pages

- **Home / index:** grid of recipe cards (photo, title, total time, course), with a filter panel and a text search on titles.
- **Recipe page:** photo, title, times, servings, ingredient list (tick-off checkboxes for cooking), a **"Show in grams"** toggle, method, notes, source link, "Goes well with", and "Add to planner".
- **Site interface** (buttons, labels) is in English. Recipe content shows in its own language, with a small EN/PT marker on cards and a language filter. *(My call; a Portuguese interface could be added later.)*
- **Planner:** week view (below).
- **Categories:** each category or course links to the filtered index (filter state lives in the URL, so it can be bookmarked).

Rough recipe page on a phone:

```
┌──────────────────────────┐
│  [ photo, taped corners ]│
│  Lemon Garlic Roast      │  ← handwritten heading
│  Chicken                 │
│  ⏱ 1h 15m · serves 4     │
│  #chicken #weeknight     │
│ ─────────────────────────│  ← ruled paper lines
│  Ingredients             │
│  ☐ 1 whole chicken       │
│  ☐ 6 cloves garlic       │
│  Method                  │
│  1. …                    │
│  Goes well with →  [card]│
│  [ + Add to planner ]    │
└──────────────────────────┘
```

### Filtering

All in the browser, against a JSON index generated at build time.
- **Ingredients:** "must include" and "must not include" chips with autocomplete from canonical ingredient names. A recipe matches if it has all the included and none of the excluded.
- **Time:** total time (prep + cook) as quick buckets: ≤ 20 min, ≤ 45 min, ≤ 90 min, any.
- **Categories:** multi-select for course, categories and cuisine. Matches any selected value within a group, and all groups together.

### Convert to grams

- Off by default: the page shows the original `text`. The toggle swaps each line to a converted amount and remembers the choice on the device.
- Weight units (oz, lb, kg) → g, exact.
- Dry volume (cup, tbsp, tsp) → g using a per-ingredient density table in the repo (flour, sugar, butter, rice, oats, …), shown as "≈ 60 g flour". *(My call: liquids such as water, milk and oil go to ml, which is the measure people actually use for them.)*
- No density known, or a count unit (1 lemon, 6 cloves): the line is left as written. The page never shows a made-up number.

### Pairing suggestions

Computed at build time for each recipe, top 3 shown:
1. Explicit `pairsWith` links, counted in both directions (strongest).
2. Complementary courses: main ↔ side/salad/sauce, main → dessert, soup ↔ baking (bread), and so on.
3. Bonus for the same cuisine and shared tags. Penalty for pairing two recipes that share the main ingredient.

The importer agent may suggest `pairsWith` from the recipes already in the collection.

### Week planner

- Monday–Sunday view with previous/next week navigation. Each day has **breakfast, lunch and dinner**. Any of them can be empty, and each can hold several items (e.g., a main and a side).
- Add a recipe from its page ("Add to planner" → choose day and slot), or from the planner with a recipe picker. Free-text entries are allowed ("leftovers", "eating out").
- When a main is placed, the planner shows its pairing suggestions as one-tap additions.
- Data: Firestore document `households/home/weeks/{YYYY-Www}` holding the slots → recipe slugs or free text, plus the shopping-list state. One shared household, so everyone allowed sees the same plan.

### Shopping list

- A "Shopping list" view for each planned week, built live from the planned recipes.
- Lines are merged by canonical `item`. Amounts are added up when units are compatible (converted to a common unit, metric when mixed). Otherwise they are listed side by side ("flour: 250 g + 1 cup"). Lines with no amount appear once ("salt").
- Each line shows which recipes need it. Tick-offs and extra hand-added items ("kitchen roll") are saved in the week's Firestore document, so they show up on every signed-in device.
- Grouped by a simple aisle map (produce, dairy, meat & fish, pantry, other) kept in the repo. *(My call.)*
- Quantities are per recipe as written (servings scaling is a non-goal).
- Signed out: the planner page shows a "Sign in with Google" button. Recipes never need sign-in.

### Auth and security

- Firebase Auth with the Google provider.
- `firestore.rules` allows read and write only when the user's verified email has a document in an `allowlist` collection, which is managed in the Firebase console. This keeps personal emails out of the public repo. Everything else is denied.
- The Firebase web config is public by design. The rules are the real protection.

### Import agent

A Claude Code agent at `.claude/agents/recipe-importer.md`. Use: "import https://…".
1. Check that no existing recipe has the same `source`. If one does, stop and report.
2. Fetch the page. Prefer schema.org `Recipe` JSON-LD data, and fall back to reading the page content.
3. Map the data to the recipe format, **keeping the recipe's language and original measurements**: `text` verbatim, `lang` detected (en/pt; other languages are reported and not imported), canonical English `item`, structured `qty`/`unit`, minutes, course and categories (reusing existing categories before inventing new ones), and suggested `pairsWith`. Category and tag names are in English for consistent filtering. *(My call.)*
4. Download the main image (and step images if there are any) with a helper script that resizes to at most 1600 px wide WebP.
5. Write `recipes/<slug>/index.md`, run the schema check, then commit ("Add recipe: <title>") and push. The deploy follows automatically.
6. Report what it saved and anything it guessed. If it can't find a real ingredient list or method, it stops instead of making things up.

### Look and feel

- **Light:** warm cream paper, faint ruled lines and a margin line, ink-blue and pencil-grey text, photos as taped-in snapshots, recipe cards like index cards.
- **Dark:** a dark notebook (deep charcoal-brown paper) with soft off-white "chalk" ink and muted accent colours. Contrast meets WCAG AA.
- **Type:** handwritten display font for headings only (for example Caveat), and a readable serif for body text (for example Lora). Self-hosted fonts, so no calls to outside font services.
- Theme follows the system setting by default, with a manual toggle remembered on the device.
- Textures are CSS-only or tiny images, to keep pages fast on phones.

### Hosting and deploy

- Firebase Hosting (free tier: 10 GB storage, 360 MB/day transfer, plenty for personal use).
- A GitHub Action on every push to `main` builds the site and deploys it with the official Firebase Hosting action. Pull requests get preview channels.
- Firestore rules are deployed by the same workflow.

## Left to the builder

- Exact colours, textures, and font pairing within the direction above.
- Component structure, the client-side state approach and the test setup.
- The exact pairing weights.
- Seed recipes for development (2–3 sample recipes, removable).

## Builder's calls to check

Marked *(My call)* above: English canonical ingredient names, units and categories; English site interface; liquids converted to ml; aisle grouping for the shopping list.
