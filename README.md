# PLMA Archives System

The PLMA archive mock-up, being turned into the working system one stage at a time. Every page keeps the mock-up's design.

**Every page saves records:** accessions, bulk and box inventory, folder and item lists, arrangement projects with processing plans, preservation, digitization, photo indexing, descriptions with review, access and researchers, reference requests, job orders with reports, volunteers, How-To guides, locations and the home page introduction. Lists can be downloaded as CSV.
**Built by CollectionBuilder-CSV:** the collection pages under `/collections/` (home, a page for each collection, browse, photo index, subjects, places, timeline, search and a page for each record).

**Two parts:** `/collections/` is open to everyone and shows only approved records marked Public, under levels that are also Public. `/admin/` holds everything else, including the volunteer program, behind a login.

**Use made-up records only until the Sheet and the script are in an account PLMA owns and the staff sign-in is on and tested.**

## What is where

- `public/fields.js`: every question on every form. The forms, the A4 record and the CSV files are made from it. `public/defaults.js`: the first How-To guides and locations.
- `public/core.js`: the rules for accessions, boxes and descriptions. `public/records.js`: the rules for everything else, such as job orders and processing plans.
- `public/archive.js`: which page is open. `public/sidebar.js`: the menu on the left. `public/live.js`: loads the records, and the accession, manifest and box form pages.
- `screens.html`: the design of the accession, manifest, intake and box form pages. Run `npm run build` after changing it.
- The other pages: `overview.js` (home, Overview), `lists.js` (box lists and their forms), `arrange.js`, `care.js` (preservation, digitization), `indexing.js`, `jobs.js` (tasks, volunteers), `guides.js` (How-To, locations, access, reference), and `parts.js` for the pieces they share.
- `sheet/`: the script of the Google Sheet. `site/`: the staff sign-in page and what joins the forms to the website. See "The website and the Google Sheet" below.
- `src/worker.js`: the server of the Cloudflare version. It opens the collection pages to everyone and refuses `/admin/` to anyone who has not logged in through Cloudflare Access.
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

## The website and the Google Sheet

https://mrlessegers.github.io/plma-archives-system/ works like the UPFI Periodical Index. The Google Sheet is the only home of the records, the forms and their rules live in its script, and the website shows the same forms to signed-in staff.

- **Public finding aids** (`collections/`): approved records marked Public. Nobody needs to sign in.
- **Sign in** (`sign-in.html`): staff and volunteers use their Google account. The script checks the account against the staff list on every request, so a removed person is out at once. A sign-in lasts 7 days. An "Edit this record" link then appears on the finding aids.
- **The forms** (`admin/`): the same forms as the PLMA menu in the Sheet. Admins do everything. Staff fill in the inventory, processing and description forms, but do not approve, or manage volunteers, researchers, requests, job orders, locations, guides, the home page or the staff list. Volunteers see only job orders, their own reports and profile, guides, locations, the inventory forms, digitization, and photo indexing up to review, once an admin sets "May sign in" on their entry and their agreement is signed.
- **The Volunteer program** (`volunteers/`): a page of its own with its own menu, made of the same files as `admin/` and behind the same sign-in. Volunteers land here. `site/start.js` tells the two pages apart.

The Sheet stays private. Do not share it by link. The script gives the website only the approved Public records, and anything else only to signed-in staff.

### The forms on the public pages

`volunteer.html`, `researcher.html` and `request.html` (research, archives visit, take down) are for anyone, without a sign-in. Their questions are `WEB_FORMS` in `public/fields.js`. `tools/public-forms.mjs` draws them, and `site/public-form.js` sends them to the script.

- What people send goes only into the tab "From the website" of the private Sheet. It is never in the public feed, and the script answers with a number and nothing else.
- An admin opens it under Admin > From the website. Accepting it makes a volunteer (no sign-in, agreement pending), a researcher (waiting), a request or a takedown. Declining keeps the entry with a note.
- Against misuse: a hidden question that only programs fill in, short answers, 5 forms a day from one email address, and 40 a day in all. Takedowns have their own 40.
- Nobody is emailed. The number beside View For Approval counts what waits.

### How a change reaches the public pages

`.github/workflows/site.yml` runs after each change to `main`, about once an hour, and when someone presses Actions > Update the site from the Google Sheet > Run workflow. It gets the approved Public records from the script, checks them (`tools/fetch-public.mjs`) and builds the site. If a check fails, the run gets a red cross and the live site stays as it was.

- The run also stops when no records arrive, or when more than half would disappear. If that is right, run it by hand and tick "Allow a large removal".
- Until the Sheet has its first approved Public record, the public pages show the made-up records in `practice/`. After that they only show the Sheet's.
- A record changed from Public stays on the live pages until the next run. To remove it sooner, run it by hand.
- GitHub pauses hourly runs after 60 days without a change to a public repository. The Actions page then shows a button to turn them on again.

### Subject headings

The Subject headings page lists themes, sub-themes, LC Subject Headings, and personalities and organizations, each marked PLMA or LC. The list is kept in the Sheet by admins. A heading appears only when an approved Public record uses it, and the update stops if the Sheet sends any other. `public/headings.js` makes the page.

### Changing a form

The forms are in `public/`, the script is in `sheet/`.

    npm run forms     writes the three files to paste into the Sheet's Apps Script, in sheet/build/
    npm run site      builds the website into preview/, with the made-up records in practice/ (needs Ruby)

After a change, put the new files in the Sheet's script and deploy a new version of the same web app, so its address stays the same. Do this before the change goes to `main`. A new question on a form also needs its column in the Sheet and in `sheet/layout.json`.

### Never in this repository

Everyone can read it and its run logs. Keep out: records, photographs from the collection, the Sheet's own address, staff email addresses and passwords. The address of the script (`/exec`) and the Google client ID may be public.

## Public programs and the Bulletin

Admins write them in the archive (Public Programs, and Bulletin for news and announcements), save a draft, add photos, then publish. The website picks up published entries within an hour. Every photo added to a published entry is public. Only the formatting listed in `public/richtext.js` is kept.

## Put it online with Cloudflare

On hold. This is another way to run the same pages, with a Cloudflare database in place of the Google Sheet.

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

Dates are kept in the form that sorts (1980/1999, 198X) and shown in words by `_plugins/plma_dates.rb`. While the site shows the made-up records, `tools/build-site.mjs` puts a yellow line on every page that says so.

The first five collections have files in `collectionbuilder/pages/` and lines in `_data/config-nav.csv`. A collection that was added later gets its page and its place in the menu from `_plugins/plma_collections.rb`, once its own description is approved and Public.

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

- A researcher login. Records marked "Approved researchers" are seen by admins only for now.
- Email: a missing report or a new job is shown on the Tasks page, but nobody is emailed.
- Space for all the photographs. One photo database holds about 1,500, and the archive has about 12,000 prints.
- Deleting. An entry on a box list can be removed and put back; accessions, boxes and descriptions cannot. Mistakes are edited, and each edit is logged.
