# PLMA Archives System

The PLMA archive mock-up, being turned into the working system one stage at a time. Every page keeps the mock-up's design.

**Every page saves records:** accessions, bulk and box inventory, folder and item lists, arrangement projects with processing plans, preservation, digitization, photo indexing, descriptions with review, access and researchers, reference requests, job orders with reports, volunteers, How-To guides, locations and the home page introduction. Lists can be downloaded as CSV.
**Built by CollectionBuilder-CSV:** the collection pages under `/collections/` (home, the five collections, browse, photo index, subjects, places, timeline, search and a page for each record).

**Use made-up records only until the site is in an account PLMA owns and the sign-in below is on and tested.**

## What is where

- `public/fields.js`: every question on every form. The forms, the A4 record and the CSV files are made from it. `public/defaults.js`: the first How-To guides and locations.
- `public/core.js`: the rules for accessions, boxes and descriptions. `public/records.js`: the rules for everything else, such as job orders and processing plans.
- `public/archive.js`: the menu, and which page is open. `public/live.js`: loads the records, and the accession, manifest and box form pages.
- `screens.html`: the design of the accession, manifest, intake and box form pages. Run `npm run build` after changing it.
- The other pages: `overview.js` (home, Overview), `lists.js` (box lists and their forms), `arrange.js`, `care.js` (preservation, digitization), `indexing.js`, `jobs.js` (tasks, volunteers), `guides.js` (How-To, locations, access, reference), and `parts.js` for the pieces they share.
- `src/worker.js`: the server. It refuses anyone who has not signed in through Cloudflare Access.
- `public/describe.js`: the Description pages. `public/collections.js`: turns approved descriptions into CollectionBuilder's CSV. Only the columns named there leave the database.
- `collectionbuilder/`: the CollectionBuilder-CSV template (MIT licence, by the CollectionBuilder team), set up for PLMA. See "The collection pages" below.
- `migrations/` and `migrations-photos/`: the database tables.

## Try it on your own computer

Needs Node.js 22 or later.

    npm install
    npm run build
    npm run setup:local
    npm run dev

Then open http://localhost:8787. Records stay on that computer. `npm test` runs the checks.

## Put it online

These steps have not been run on a real Cloudflare account yet.

1. `npx wrangler login`, and choose the account to use.
2. `npm run deploy`. This creates the two databases and writes their IDs into `wrangler.jsonc`. The site answers "This site is for signed-in PLMA staff only" to everyone.
3. `npm run setup:online`. This creates the tables.
4. In the Cloudflare dashboard, open Workers & Pages, choose `plma-archive`, open the Access tab, and choose "Protect this Worker behind Access" for all traffic. Allow only the staff email addresses.
5. Test it: open the site in a private window. It must ask you to sign in, and an address that is not on the list must be refused.
6. Update the collection pages for the first time, as described next.

Cloudflare asks for payment details when you choose the free Access plan, although it does not charge for it.

## The collection pages (CollectionBuilder)

How a record gets there: someone describes it in Processing > Description, an archivist approves it, and the next update adds it. The update reads the approved descriptions from the database, writes `collectionbuilder/_data/plma-metadata.csv` and `plma-collections.csv`, and CollectionBuilder builds the pages into `public/collections/`. Nobody edits the CSV by hand. These files hold records, so `.gitignore` keeps them out of GitHub.

- "Staff only" records, and everything under them, are left out. So are drafts, the restriction reason, the box and shelf, and staff names.
- An edit to an approved record waits for a new approval. Until then the pages keep the approved wording.
- Pictures are sent by the server after it checks the sign-in and the record's access level.
- Everything on these pages is seen by everyone who can sign in.

Update from your own computer (needs Ruby 3.1 or later with Bundler):

    cd collectionbuilder && bundle install && cd ..
    npm run collections:local     records on this computer, then npm run dev
    npm run publish               records on Cloudflare, then puts the site online

Update without Ruby on anyone's computer: Cloudflare can do the build. This needs the code in a private GitHub repository. These steps have not been run yet.

1. In Cloudflare, open the `plma-archive` Worker, Settings > Builds, and connect the repository.
2. Build command: `cd collectionbuilder && bundle install && cd .. && npm run collections:online`. Deploy command: `npx wrangler deploy`.
3. The build's usual token cannot read the databases. Make a token that also has D1 permission and choose it there.
4. Under Deploy Hooks, create one and copy its address. Run `npx wrangler secret put DEPLOY_HOOK` and paste it. The "Update the collection pages" button now works. Treat the address like a password.

The private practice copy: `npm run collections:practice` builds the pages from the made-up records in `practice/`. Run `npm run collections:local` again before using the real site.

What was changed in the template: `_config.yml`, `_data/`, `pages/`, `_sass/_custom.scss`, the header, footer and item pages, and new layouts (`plma-home`, `collection`, `photos`, `item/group`). The map, the data downloads and outside logos are removed, because the archive is restricted and maps load from other companies' servers. Changes inside CollectionBuilder's own scripts are marked "PLMA".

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
- A separate researcher sign-in: a researcher who signs in could also open Processing. Until that is built, let only staff sign in.
- Email: a missing report or a new job is shown on the Tasks page, but nobody is emailed.
- Space for all the photographs. One photo database holds about 1,500, and the archive has about 12,000 prints.
- Deleting. An entry on a box list can be removed and put back; accessions, boxes and descriptions cannot. Mistakes are edited, and each edit is logged.
