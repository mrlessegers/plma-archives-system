# PLMA Archives System

The PLMA archive mock-up, being turned into the working system one stage at a time. Every page keeps the mock-up's design.

**Every page saves records:** accessions, bulk and box inventory, folder and item lists, arrangement projects with processing plans, preservation, digitization, photo indexing, descriptions with review, access and researchers, reference requests, job orders with reports, volunteers, How-To guides, locations and the home page introduction. Lists can be downloaded as CSV.
**Built by CollectionBuilder-CSV:** the collection pages under `/collections/` (home, the five collections, browse, photo index, subjects, places, timeline, search and a page for each record).

**Two parts:** `/collections/` is open to everyone and shows only approved records marked Public, under levels that are also Public. `/admin/` holds everything else, including the volunteer program, behind a login.

**Use made-up records only until the site is in an account PLMA owns and the sign-in below is on and tested.**

## What is where

- `public/fields.js`: every question on every form. The forms, the A4 record and the CSV files are made from it. `public/defaults.js`: the first How-To guides and locations.
- `public/core.js`: the rules for accessions, boxes and descriptions. `public/records.js`: the rules for everything else, such as job orders and processing plans.
- `public/archive.js`: the menu, and which page is open. `public/live.js`: loads the records, and the accession, manifest and box form pages.
- `screens.html`: the design of the accession, manifest, intake and box form pages. Run `npm run build` after changing it.
- The other pages: `overview.js` (home, Overview), `lists.js` (box lists and their forms), `arrange.js`, `care.js` (preservation, digitization), `indexing.js`, `jobs.js` (tasks, volunteers), `guides.js` (How-To, locations, access, reference), and `parts.js` for the pieces they share.
- `src/worker.js`: the server. It opens the collection pages to everyone and refuses `/admin/` to anyone who has not logged in through Cloudflare Access.
- `public/describe.js`: the Description pages. `public/collections.js`: turns approved descriptions into CollectionBuilder's CSV. Only the columns named there leave the database.
- `collectionbuilder/`: the CollectionBuilder-CSV template (MIT licence, by the CollectionBuilder team), set up for PLMA. See "The collection pages" below.
- `migrations/` and `migrations-photos/`: the database tables.

## Try it on your own computer

Needs Node.js 22 or later.

    npm install
    npm run build
    npm run setup:local
    npm run dev

Then open http://localhost:8787/admin/ (the public pages are at http://localhost:8787). Records stay on that computer. `npm test` runs the checks.

## The online preview (GitHub Pages)

https://mrlessegers.github.io/plma-archives-system/ shows the public finding aids with the made-up records in `practice/`. `.github/workflows/preview.yml` builds it after each change to `main`. `npm run preview` builds the same files into `preview/`.

- **The admin pages are not on the preview yet.** They are built and tested, but not yet inside Google. To turn them on, add the place that keeps the records to the build line in `preview.yml`. They will be at `admin/`.
- **The Google Sheet (chosen):** the place is the web app address of the script attached to the sheet, `https://script.google.com/macros/s/.../exec`. An admin logs in with an access key made from the sheet's PLMA menu. The address may be public. A key, or the sheet's own address, must never be written in this repository. `public/sheet.js` does the saving.
- **A private GitHub repository (kept as another way):** the place is `owner/repository#branch`. An admin logs in with a GitHub token that can open only that repository. The pages refuse to open if it is public. For now this works only for the owner of a personal repository. `public/github.js` does the saving.
- `public/login.js` is the login page of both, and `public/browser-store.js` is what they share. The key stays in the browser tab. The rules in `core.js` and `records.js` are the ones the Cloudflare version uses, so the place can be changed later.
- Never save records in this repository: everyone can read it. Anyone can also read the code and blank forms of the admin pages, but not the records.
- New approvals do not reach the public pages by themselves yet.

## Put it online with Cloudflare

These steps have not been run on a real Cloudflare account yet.

1. `npx wrangler login`, and choose the account to use.
2. `npm run deploy`. This creates the two databases and writes their IDs into `wrangler.jsonc`. The admin pages stay closed to everyone until step 5.
3. `npm run setup:online`. This creates the tables.
4. In the Cloudflare dashboard, open Zero Trust and add a self-hosted Access application for the site's address with the path `admin`. Allow only the admins' email addresses. Do not use the one-click "Protect this Worker" button: it would also close the public pages.
5. Copy your team name (the part before `.cloudflareaccess.com`) and the application's Audience (AUD) tag into `ACCESS_TEAM` and `ACCESS_AUD` in `wrangler.jsonc`, then run `npm run deploy` again. The server checks every admin request against these.
6. Update the collection pages for the first time, as described next.
7. Test it in a private window. The collection pages must open without a login. `/admin/` must ask for one, and an address that is not on the list must be refused. A record that is not marked Public must not appear in the search.

Cloudflare asks for payment details when you choose the free Access plan, although it does not charge for it.

## The collection pages (CollectionBuilder)

How a record gets there: someone describes it in Processing > Description, an archivist approves it, and the next update adds it. The update reads the approved descriptions from the database, writes `collectionbuilder/_data/plma-metadata.csv` and `plma-collections.csv`, and CollectionBuilder builds the pages into `public/collections/`. Nobody edits the CSV by hand. These files hold records, so `.gitignore` keeps them out of GitHub.

- Only records marked "Public" are included, and only when every level above them is Public too. "Staff only" and "Approved researchers" records are left out. So are drafts, the restriction reason, the box and shelf, and staff names.
- An edit to an approved record waits for a new approval. Until then the pages keep the approved wording.
- Pictures are sent by the server after it checks that the record is still Public.
- Anyone on the internet can open these pages. A record changed from Public loses its pictures at once, but its text stays until the next update, and copies people saved cannot be recalled.
- Search engines are asked not to list the pages. To change that, set `noindex: false` in `collectionbuilder/_config.yml` and remove `X-Robots-Tag` from the public pages in `src/worker.js`.

Update from your own computer (needs Ruby 3.1 or later with Bundler):

    cd collectionbuilder && bundle install && cd ..
    npm run collections:local     records on this computer, then npm run dev
    npm run publish               records on Cloudflare, then puts the site online

Update without Ruby on anyone's computer: Cloudflare can do the build. This needs the code in a GitHub repository. These steps have not been run yet.

1. In Cloudflare, open the `plma-archive` Worker, Settings > Builds, and connect the repository.
2. Build command: `cd collectionbuilder && bundle install && cd .. && npm run collections:online`. Deploy command: `npx wrangler deploy`.
3. The build's usual token cannot read the databases. Make a token that also has D1 permission and choose it there.
4. Under Deploy Hooks, create one and copy its address. Run `npx wrangler secret put DEPLOY_HOOK` and paste it. The "Update the collection pages" button now works. Treat the address like a password.

The private practice copy: `npm run collections:practice` builds the pages from the made-up records in `practice/`. Run `npm run collections:local` again before using the real site.

What was changed in the template: `_config.yml`, `_data/`, `pages/`, `_sass/_custom.scss`, the header, footer and item pages, and new layouts (`plma-home`, `collection`, `photos`, `item/group`). The map, the data downloads and outside logos are removed, because some records are sensitive and maps load from other companies' servers. Changes inside CollectionBuilder's own scripts are marked "PLMA".

## Move it to another account

A personal account is fine for the sandbox. For the PLMA account, start from a fresh copy of this folder, or delete the two `database_id` values from `wrangler.jsonc`. Run `npx wrangler logout`, then repeat the steps above. The new site starts empty. Delete the sandbox site and its databases when it is no longer needed.

## Limits of the free plan (checked December 2026)

- Sign-in: 50 people.
- Records: 500 MB for each database, 5 GB in total.
- Traffic: 100,000 requests and 100,000 saved rows a day.
- Files: 20,000 for one site, which is about one for each record on the collection pages.
- Photos are shrunk to about 1,600 pixels. At roughly 250 KB each, the photo database holds about 1,500.
- Cloudflare can restore a database to any point in the last 7 days. Download the CSV files regularly as your own backup. Photos are not in the CSV files.

## Not built yet

- Different permissions for admins and volunteers: everyone who signs in can do everything here. The admin and volunteer views on the Tasks page only change what is shown.
- A researcher login. Records marked "Approved researchers" are seen by admins only for now.
- Email: a missing report or a new job is shown on the Tasks page, but nobody is emailed.
- Space for all the photographs. One photo database holds about 1,500, and the archive has about 12,000 prints.
- Deleting. An entry on a box list can be removed and put back; accessions, boxes and descriptions cannot. Mistakes are edited, and each edit is logged.
