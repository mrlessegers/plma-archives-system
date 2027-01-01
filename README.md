# Philippine Labor Movement Archive: website and records system

This repository holds the code of the PLMA website and of the forms that staff and volunteers use. This guide says how the site works, and how to change its basic parts.

- For anyone who looks after the site. Sections 1 to 17 need no programming, unless a step says so. Sections 18 to 21 are for developers.
- Checked against the code and the live site on January 1, 2027 (script version 22).
- What was decided and what to build next is in a separate handoff file. Ask PLMA's admins for it.

**Use made-up records only until the Google Sheet and its script belong to an account that PLMA owns, and the forms have been tested there.**

## Quick links

| What | Where |
|---|---|
| Public site | https://mrlessegers.github.io/plma-archives-system/ |
| Staff, volunteer and researcher sign-in | https://mrlessegers.github.io/plma-archives-system/sign-in.html |
| Archive (admins and staff) | https://mrlessegers.github.io/plma-archives-system/admin/ |
| Volunteer Program | https://mrlessegers.github.io/plma-archives-system/volunteers/ |
| Demo with made-up records, no sign-in | https://mrlessegers.github.io/plma-archives-system/demo/ |
| Demo of the admin side | https://mrlessegers.github.io/plma-archives-system/demo/admin/ |
| Updates of the site (green tick or red cross) | https://github.com/mrlessegers/plma-archives-system/actions |
| Google Sheet with the records | Private. Open it from the Google Drive of the account that owns it. |

## Contents

**How it works**
1. [The parts and how they connect](#1-the-parts-and-how-they-connect)
2. [Who can do what](#2-who-can-do-what)
3. [From a box to a public page](#3-from-a-box-to-a-public-page)
4. [How the public pages are updated](#4-how-the-public-pages-are-updated)
5. [The forms on the public pages](#5-the-forms-on-the-public-pages)

**How to change things**

6. [Which kind of change is it?](#6-which-kind-of-change-is-it)
7. [Changes you make after signing in](#7-changes-you-make-after-signing-in)
8. [How to edit a file here](#8-how-to-edit-a-file-here)
9. [Words and photos on the public pages](#9-words-and-photos-on-the-public-pages)
10. [Menus](#10-menus)
11. [Colors and fonts](#11-colors-and-fonts)
12. [Collections](#12-collections)
13. [Questions and choices on the forms](#13-questions-and-choices-on-the-forms)
14. [Other settings](#14-other-settings)
15. [Put a new script in the Google Sheet](#15-put-a-new-script-in-the-google-sheet)

**Looking after it**

16. [When something goes wrong](#16-when-something-goes-wrong)
17. [What must never be in this repository](#17-what-must-never-be-in-this-repository)

**For developers**

18. [What is where](#18-what-is-where)
19. [Run it on your own computer](#19-run-it-on-your-own-computer)
20. [Limits](#20-limits)
21. [The Cloudflare version (on hold)](#21-the-cloudflare-version-on-hold)

---

# How it works

## 1. The parts and how they connect

```
  Staff, volunteers, researchers                     Everyone
        |  sign in with Google                          |  no sign-in
        v                                               v
  /admin/   /volunteers/   Reading room          /collections/  public pages
        |                                          |           ^
        |  every save and every read               |  forms    |  built by GitHub
        v                                          v           |
  +-------------------------------------------------------+    |
  |  Apps Script, inside the Google Sheet                 |    |
  |  checks who is asking, and every rule                 |----+
  +-------------------------------------------------------+  only approved records
        |                                                    marked Public
        v
  Google Sheet (private): the only home of the records
  Google Drive folder (private): reference photos
```

- **The Google Sheet** holds every record. It is private and must stay private.
- **The script** in the Sheet is the only door to it. It checks each request, so hiding a button on a page is never the only protection.
- **The website** is on GitHub Pages and holds no private records. The pages under `/admin/` and `/volunteers/` are empty forms until someone signs in.
- **The same forms** also open inside the Sheet, from its **PLMA** menu.
- **The public pages** are made with [CollectionBuilder-CSV](https://collectionbuilder.github.io/). GitHub builds them from the approved Public records.
- **The demo** is a separate copy with made-up records. It never reaches the real Sheet, and "Start over" resets it.

## 2. Who can do what

| Role | How someone gets it | What they can do |
|---|---|---|
| Visitor | Nobody signs in | Read the public pages and send the public forms |
| Researcher | Status Approved, terms Signed, and the end date has not passed (**Access > Researchers**) | Read approved records marked Public or "Approved researchers", in the Reading room |
| Volunteer | Standing Active, agreement Signed, and "May sign in" is Yes (**Volunteer Program > Manage Volunteers**) | Job orders, their own reports and profile, How-tos, locations, inventory forms, digitization, and photo indexing up to review |
| Staff | An admin adds the Google account (**Admin > Staff accounts**) | Inventory, processing and description forms. No approvals. Donor details show as "Kept by admins". |
| Admin | The same page, with the role Admin | Everything, including approvals, people, requests, programs and the Bulletin |

- A sign-in lasts 7 days. The script checks the role on every request, so a person who is removed is out at once.
- The system always keeps at least one admin.
- **The roles protect the website, not the Sheet.** Anyone who can open the Sheet sees everything in it. Share it with admins only, and never by link.

## 3. From a box to a public page

The archive has seven stages. Research requests and retrieval are in their own menu section, Reference.

| Stage | What happens |
|---|---|
| 1. Intake | Log what arrived, in an accession record that prints on A4. An admin clears, quarantines or declines it. |
| 2. Inventory | Four levels: bulk count, boxes, folders, single items. A level that is not needed can be skipped. |
| 3. Arrangement | Four steps: Plan, Arrange, Describe, Finish. An admin approves the plan. Labels and slips can be printed. |
| 4. Preservation | Record condition and treatment. |
| 5. Digitization | Queue scans, then record file names, checksums and quality checks. The master files are not stored here. |
| 6. Description | Write ISAD(G) descriptions, index photographs, and use the subject headings. |
| 7. Access | Policy and donor terms, access levels, researchers, takedowns. |

A record appears on the public pages only when **all** of these are true:

1. An admin approved its description.
2. "Who may see it" says **Public**.
3. Every level above it (collection, series, file) is approved and Public too.

An edit to an approved record waits for a new approval. Until then the public pages keep the approved wording.

These never reach the public pages: drafts, notes, the reason for a restriction, the box and shelf, and staff names.

## 4. How the public pages are updated

The workflow **Update the site from the Google Sheet** ([site.yml](.github/workflows/site.yml)) gets the approved Public records, checks them, builds the site and puts it online. It runs:

- after every change to the `main` branch,
- on a schedule, and
- when someone starts it by hand.

**Do not count on "every hour".** The schedule asks for an hourly run, but GitHub starts them late or skips some. In the last days of December 2026 they came about 4 to 11 hours apart.

**To update the site now:** open [Actions](https://github.com/mrlessegers/plma-archives-system/actions/workflows/site.yml), press **Run workflow**, then the green **Run workflow** button. Wait for the green tick.

**To take a record off the public pages:** change "Who may see it" in its description, then run the update by hand. Until that run ends, the old page stays online. Copies that other people saved cannot be recalled.

Safety rules in the update:

- If a check fails, the run gets a red cross and the live site stays as it was.
- It stops when the Sheet sends no records, or when more than half would disappear. If that is right, run it by hand and tick **Allow a large removal**.
- The made-up samples in `practice/` showed only until the Sheet had its first public entry. They do not come back.

## 5. The forms on the public pages

| Page | What it sends |
|---|---|
| Register as a volunteer | Volunteer |
| Register as a researcher | Researcher |
| File a request | Research request, archives visit or takedown |
| Donate materials | Donation offer |

- What people send goes only to the private Sheet, and waits under **Admin > From the website**. Donation offers also have their own page, **Manage donation offers**.
- Accepting an entry makes a volunteer, a researcher, a request or a takedown. Accepting a registration does **not** let the person sign in yet. See section 2.
- Accepting a donation offer leads to a new intake. Declining it prepares a regret letter that an admin sends by hand.
- **Admins get an email** when a form arrives. It gives the kind and the number, without names or details. Turn it on or off in the Sheet: **PLMA > Email notices on or off**.
- **The sender gets no email from the system.** An admin replies by hand.
- Old entries: declined or unanswered forms go to the waste bin after 1 year, and accepted research and visit requests after 3 years. The bin deletes them about 6 months later. Takedowns, donors, volunteers and researchers are not removed this way. The privacy page promises these periods, so change both together.

---

# How to change things

## 6. Which kind of change is it?

| You want to change | Where | New script in the Sheet? |
|---|---|---|
| Records, people, headings, How-tos, locations, programs, news, the manual | After signing in (section 7) | No |
| Words, photos or menu of the public pages | `collectionbuilder/` (sections 9 and 10) | No |
| Colors of the public pages | `collectionbuilder/` (section 11) | No |
| Colors of the admin pages | `public/style.css` and others (section 11) | Only so that the window inside the Sheet matches |
| Questions, choices, rules, roles | `public/` and `sheet/` (section 13) | **Yes, and first** |

**The most important rule.** Every change to `main` goes to the live site by itself. The script in the Sheet does not: someone pastes it in by hand. If the website is newer than the script, saving can fail. So for the last row, put the change on a branch, update the script (section 15), and only then merge to `main`.

To see which script is live, open this address. `version` must be the same as `LAYOUT` in [sheet/Code.gs](sheet/Code.gs):

https://script.google.com/macros/s/AKfycbzFNnkoVoJ9WVgXJrC9NpjQkvrF4I46dItnqACkvNsUtnn6p1ibc5_AghCrUXeNBHbrYQ/exec?what=config

## 7. Changes you make after signing in

None of these need this repository.

| To change | Open |
|---|---|
| Who is admin or staff | Admin > Staff accounts |
| Which volunteers may sign in | Volunteer Program > Manage Volunteers |
| Which researchers may sign in | Processing > Access > Researchers |
| Themes, sub-themes, LC headings, people, organizations, places | Processing > Description > Subject headings |
| Work locations, hours and focal persons | Volunteer Program > Manage Job Orders > Locations |
| How-tos | Volunteer Program > Manage How-tos |
| Exhibits, talks and other events | Public Programs |
| News and announcements | Bulletin |
| A collection's text, date range and cover photo on the public site | Describe records: its description at the level Collection (fonds) |
| The name of a collection that was added later | Collections home > Change the name |
| The introduction on the staff home page | Collections home |
| The access policy and donor terms | Processing > Access > Policy and donor terms |
| The staff manual | Manual |

A photo added to a **published** program or Bulletin entry is public. Entries appear after the next update of the site (section 4).

## 8. How to edit a file here

For small changes of words, menus or colors, a browser is enough:

1. Open the file on GitHub, signed in to an account that may change this repository.
2. Press the pencil (**Edit this file**).
3. Make the change. Keep the marks around it, such as quotation marks, commas and `---`.
4. Press **Commit changes**, and say in a few words what you changed.
5. To make it live, commit to `main`. To prepare it first, choose **Create a new branch**.
6. Look at [Actions](https://github.com/mrlessegers/plma-archives-system/actions). A green tick means it is live. With a red cross, the site stays as it was.

To undo a change, open the file's **History**, open the version from before, copy its text and commit it again.

## 9. Words and photos on the public pages

| What | File |
|---|---|
| Home page: big title, sentence under it, "About the archive" strip | [collectionbuilder/_layouts/plma-home.html](collectionbuilder/_layouts/plma-home.html) |
| About page, with the office addresses | [collectionbuilder/pages/about.md](collectionbuilder/pages/about.md) |
| Privacy page | [collectionbuilder/pages/privacy.md](collectionbuilder/pages/privacy.md) |
| Text above each public form | `volunteer.md`, `researcher.md`, `request.md` and `donate.md` in [collectionbuilder/pages/](collectionbuilder/pages/) |
| Top of the Reading room | [collectionbuilder/pages/reading-room.md](collectionbuilder/pages/reading-room.md) |
| Footer, with the four links on the home page | [collectionbuilder/_includes/footer.html](collectionbuilder/_includes/footer.html) |
| Name at the top of every public page | [collectionbuilder/_includes/collection-banner.html](collectionbuilder/_includes/collection-banner.html) |
| Site title and the description for browsers | `title`, `tagline`, `description` and `organization-name` in [collectionbuilder/_config.yml](collectionbuilder/_config.yml) |

The files ending in `.md` are plain text. `#` makes a heading, `- ` a list, `**words**` bold, and `[words](address)` a link. Leave the lines between the two `---` at the top, and any line with `data-form`, as they are.

Change the "Last updated" date when you change the privacy page.

**The name.** Write "Philippine Labor Movement Archive" in full, or "PLMA" alone. Never add "Archive" after "PLMA", because the letter A already says it. The full name is also written in `screens.html`, `public/index.html`, `public/archive.js`, `public/print.js`, `public/manual.js`, `public/admin-pages.js`, `site/sign-in.js`, `tools/build-site.mjs`, `tools/build-demo.mjs` and `sheet/Code.gs`.

**The two photos on the home page** are in [collectionbuilder/assets/img/](collectionbuilder/assets/img/): `photos-on-table.jpg` and `photo-in-hand.jpg`. To replace one, upload a new photo with the same file name. Then change its description, the `alt="..."` text in `plma-home.html`.

Before you upload a photo, remove its hidden details, such as the place and date it was taken. Ask who can be recognized in it: this repository is public, and old versions of a file stay in its history.

**A new page.** Make a file such as `collectionbuilder/pages/visit-us.md`:

```
---
title: Visit us
layout: page-narrow
permalink: /visit-us.html
---

# Visit us

Write the text here.
```

Then add it to the menu, as the next section says.

## 10. Menus

**The public menu** is [collectionbuilder/_data/config-nav.csv](collectionbuilder/_data/config-nav.csv). Each line is one entry, in order:

```
display_name,stub,dropdown_parent
About,/about.html,
Explore the records,,
Timeline,/timeline.html,Explore the records
```

Here "About" is a link in the menu bar. "Explore the records" is a dropdown, so it has no address. "Timeline" is a link inside that dropdown. For the new page of section 9, add `Visit us,/visit-us.html,`. Keep the two commas on every line. Removing a line hides the page from the menu, but the page stays online. Places (`/locations.html`) is hidden this way.

**The archive's menu** is the list `TREE` in [public/sidebar.js](public/sidebar.js). In `page('bin', 'Waste bin', ...)`, the second part is the name people see. Change only that one. The first part is used by the code.

**The Volunteer Program's menu** is `MENU` in [public/program.js](public/program.js), with one list for admins and one for volunteers.

After you rename an entry, change the name in the manual and the How-tos too.

## 11. Colors and fonts

| Color now | Used for |
|---|---|
| `#8A3F45` | Red: links, buttons, the name at the top |
| `#672D32` | Darker red, when the pointer is on a link |
| `#3B4556` | Slate: the chosen line in the archive's menu |
| `#22262E` | Text and headings |
| `#F6F7F9` | Page background |
| `#D5D9DF` | Lines and borders |

Each color is written in several files. To change one, replace it in **all** of these where it appears:

- **Public pages:** [_sass/_custom.scss](collectionbuilder/_sass/_custom.scss) (the names `$teal`, `$ink`, `$line` and `$grey` near the top; `$teal` is an old name and now holds the red), [_data/theme.yml](collectionbuilder/_data/theme.yml) and [_data/config-theme-colors.csv](collectionbuilder/_data/config-theme-colors.csv), all in `collectionbuilder/`.
- **Archive, volunteer and sign-in pages:** [public/style.css](public/style.css), [public/live.js](public/live.js), [public/parts.js](public/parts.js) and [screens.html](screens.html). After changing `screens.html`, run `npm run build`, which makes `public/screens.js` again.

Keep enough contrast between text and background, at least 4.5 to 1, so that everyone can read it. Free checkers online measure this.

**Fonts.** Source Serif 4 is for headings and Source Sans 3 for the rest. The files are in `public/fonts/`, so no other company's server is asked. To use another font, add its `.woff2` files there, then change the `@font-face` lines and the font names in `public/style.css` and `_custom.scss`, `base-font-family` in `theme.yml`, and the names in `screens.html`. For the window inside the Sheet, change the Google Fonts address in `tools/build-form.mjs`.

## 12. Collections

**Add a collection.** Sign in, open **Intake > Log an intake**, and choose **+ A new collection** in the list of collections. Give it a name and a code of 2 to 8 letters. **The code can never change**, because every ID starts with it. Its public page and menu entry come by themselves, once its own description is approved and Public.

**Rename one of the first six** (Boy Bagwis, KMU, EILER, MayDay Multimedia, PISTON, Tambisan sa Sining). This needs a new script, because the names are in the code:

1. The name in `COLLECTIONS`, at the top of [public/fields.js](public/fields.js). Leave the code as it is.
2. `title` in its file in `collectionbuilder/pages/`, such as `kmu.md`.
3. Its line in `collectionbuilder/_data/config-nav.csv`.
4. The About page, if it names the collection.

**Do not remove a collection** that has records.

**The text, dates and cover on a collection's page** come from its description. See section 7.

## 13. Questions and choices on the forms

Every question is in [public/fields.js](public/fields.js). The forms, the printed records and the CSV files all follow it. One question looks like this:

```js
{ name: 'sub_collection', label: 'Sub-collection', type: 'text' },
```

| Part | Meaning |
|---|---|
| `name` | The column in the Sheet. **Never change it after it is in use.** |
| `label` | The question people see. Safe to reword. |
| `hint` | The small help text. Safe to reword. |
| `type` | `text`, `area` (long text), `date`, `year`, `int`, `num`, `email`, `select` (pick one), `checks` (pick several), `person`, `heading` |
| `options` | The choices of a `select` or `checks` |
| `required: true` | The form cannot be saved without an answer |
| `default` | The answer that is already filled in |

**Where each form is**

| Form | List in `fields.js` |
|---|---|
| Accession record | `ACCESSION` |
| Bulk count, box | `BULK`, `BOX` |
| Folder, negative sleeve | `FOLDER`, `SHEET` |
| Photograph, tape or disc, object | `PRINT`, `AV`, `OBJECT` |
| Preservation, digitization | `TREAT`, `DIGI` |
| Description, photo indexing | `CATALOG`, `INDEX` |
| Job order, volunteer, own profile | `JOB`, `VOLUNTEER`, `PROFILE` |
| Progress report, handover, final report | `PROGRESS`, `HANDOVER`, `FINAL` |
| Researcher, research request, takedown | `RESEARCHER`, `REQUEST`, `TAKEDOWN` |
| Public forms | `WEB_FORMS`, `DONATION` |

**Add or reword a choice**

1. Find the list in `fields.js`. Some lists are shared, such as `FORMATS` and `CONDITION` near the top, and change every form that uses them.
2. Add the new words in quotation marks, with a comma between choices. Do not use a semicolon in them.
3. Search the repository for the old words before you reword or remove a choice. Some decide what happens next, such as `Signed`, `Approved`, `Public` and `Urgent: digitize first`.
4. Old records keep the old words. The next person who edits one must pick again from the new list. Adding a choice is always safer than rewording one.
5. Put the new script in the Sheet (section 15), then merge.

**Add a question**

1. Add its line to the form in `fields.js`, with a new `name` in small letters and underscores.
2. In `sheet/Code.gs`, add the same name and label to `MORE_COLUMNS`, under the form's key. For example: `box: [['old_box_label', 'Old box label']],`. A question on a public form goes under `sent`.
3. In the same file, raise `LAYOUT` by one, such as `'22'` to `'23'`. The script then adds the column at the end of the tab by itself.
4. In `test/script.test.js`, change the version that the test expects to the same number.
5. Accessions, bulk counts, boxes and descriptions also have a table in the Cloudflare version, which the tests check. For these four, add a file such as `migrations/0006_old_box_label.sql` with `ALTER TABLE boxes ADD COLUMN old_box_label TEXT NOT NULL DEFAULT '';`, and add its name to the list in `test/helpers.js`.
6. Run `npm test`. Everything must pass.
7. Put the new script in the Sheet (section 15), then merge.

Two things do not follow by themselves. An answer on a public form that should carry over to the accepted record also needs a change in `public/records.js`. A description question that the public should see must be added to the lists of public columns in `sheet/Code.gs` and `tools/fetch-public.mjs`, to `public/collections.js`, and to `collectionbuilder/_data/config-metadata.csv`.

**Remove a question.** Take `required: true` away first, so nothing blocks. Ask a developer before deleting the line, because rules, printouts and tests may use it. Never delete the column in the Sheet.

## 14. Other settings

| What | Where | New script? |
|---|---|---|
| Presidents, for the timeline and photo indexing. When a term ends, put the end date in place of `9999-12-31` and add the next name. | `TERMS` in [public/administrations.js](public/administrations.js) | Yes |
| First How-tos and work locations. Change them after signing in instead. This file is only what a new, empty system starts with. | [public/defaults.js](public/defaults.js) | Yes |
| First list of places | [sheet/first-places.js](sheet/first-places.js) | Yes |
| Purpose and standards shown for each stage | `STAGE_INFO` in [public/overview.js](public/overview.js) | For the Sheet's window |
| Printed lists and reports | `PRINTS` in [public/print.js](public/print.js) | For the Sheet's window |
| Regret letter for donation offers | [public/admin-pages.js](public/admin-pages.js) | For the Sheet's window |
| Waste bin periods: 365, 1095 and 183 days | `KEEP_DAYS`, `KEEP_REQUEST_DAYS`, `BIN_DAYS` in [public/records.js](public/records.js). Change the privacy page too. | Yes |
| Public forms allowed in a day: 5 from one email, 40 in all | `WEB_EACH`, `WEB_DAY` in [public/records.js](public/records.js) | Yes |
| Notice emails allowed in a day: 20 | `NOTICES_A_DAY` in [sheet/Code.gs](sheet/Code.gs) | Yes |
| How long a sign-in lasts: 7 days | `SESSION_DAYS` in [sheet/Code.gs](sheet/Code.gs) | Yes |
| What volunteers may open and save | `FOR_VOLUNTEERS` in [sheet/Code.gs](sheet/Code.gs). Ask a developer. | Yes |
| Facts shown on a public record, and filters of All records | `config-metadata.csv` and `config-browse.csv` in [collectionbuilder/_data/](collectionbuilder/_data/) | No |

**Search engines** are asked not to list the site. This was chosen on purpose, because the records can name people. To allow the public pages, set `noindex: false` in `collectionbuilder/_config.yml` **and** remove the check for `noindex` in `tools/build-site.mjs`, which stops the build without it. Decide this as an archive first: listing is hard to take back.

## 15. Put a new script in the Google Sheet

Needed when section 6 or 14 says so.

1. Make the three files. On a computer with this repository, run `npm ci` once, then `npm run forms`. They are in `sheet/build/`: `Code.gs`, `Form.html` and `appsscript.json`. Never edit them by hand.
2. Open the Google Sheet, then **Extensions > Apps Script**.
3. Replace all the text of `Code.gs` and `Form.html` with the new files. Replace `appsscript.json` too if it changed. (If you do not see it, turn on **Show "appsscript.json" manifest file** in Project Settings.)
4. Press **Save**.
5. **Deploy > Manage deployments**, press the pencil, choose **New version**, then **Deploy**. **Never choose "New deployment"**: that makes a second address, and the website keeps using the old one.
6. If Google asks for permission, read what it asks and allow it.
7. Open the `?what=config` address in section 6. `version` must show the new number.
8. Merge the change to `main`.
9. In the Sheet, choose **PLMA > Check the setup**.

Raise `LAYOUT` with every new script, even when no column was added. Otherwise step 7 cannot tell the old script from the new one.

---

# Looking after it

## 16. When something goes wrong

| What you see | What to do |
|---|---|
| A change is not on the public site | Look at [Actions](https://github.com/mrlessegers/plma-archives-system/actions). No run yet: press Run workflow. Green tick: reload the page with Ctrl+F5. |
| An approved record is not public | It must be approved and Public, and so must every level above it. Then update the site. |
| A run has a red cross | Open it and read the last red lines. The live site has not changed. Messages give counts, never the words of a record. |
| "The Google Sheet did not answer" | Run it again after a few minutes. If it goes on, open the `?what=config` address in section 6. |
| "No public records" or "from ... records to ..." | If the removal is right, run it by hand with **Allow a large removal** ticked. If not, look in the Sheet first. |
| The updates stopped | GitHub turns off the schedule after 60 days without a change to a public repository. Open Actions and turn it on again. |
| Saving fails after a change to the site | The script is probably older than the website. Compare the versions (section 6). |
| Someone cannot sign in | They must use the exact Google account an admin registered. For volunteers and researchers, check every condition in section 2. |
| "Someone else ... has this name" | The history shows only names, so each person needs a different one. Add a middle initial. |
| The Sheet's window says it has no permission | Several Google accounts are open in the browser. Use a browser profile with only the account that may use the Sheet. |
| No notice emails | In the Sheet: **PLMA > Send me a test notice**. Then check **Email notices on or off**, and the spam folder. |
| A warning about the first two rows of a tab | Press Ctrl+Z. Those rows name the columns, and the forms need them. |
| Anything else in the Sheet | **PLMA > Check the setup** lists what is wrong, without showing records. |

**Backups.** Google Sheets keeps older versions (**File > Version history**). Also download a copy regularly (**File > Download > Microsoft Excel**) and keep it somewhere private. Photos are in Google Drive and are not in that copy.

## 17. What must never be in this repository

Everyone can read this repository, its whole history and the logs of its runs. Deleting a file later does not remove it from the history. Keep out:

- records, and lists or inventories of any kind,
- photographs from the collections, except the two on the home page,
- the address of the Google Sheet,
- email addresses of staff, volunteers, researchers or donors,
- passwords and keys,
- the chapters of the staff manual that only admins may read.

The address of the script (ending in `/exec`), the Google client ID, the office addresses and the public contact email may be here.

---

# For developers

## 18. What is where

| Folder or file | What it is |
|---|---|
| `public/` | The forms and pages of the archive, and their rules. Also used by the Sheet and the demo. |
| `public/fields.js` | Every question and list of choices |
| `public/core.js`, `records.js`, `arrangement.js` | The rules: accessions, boxes and descriptions; everything else; arranging |
| `public/archive.js`, `live.js`, `store.js` | Which page is open, loading the records, and saving |
| `public/sidebar.js`, `program.js` | The two menus |
| `public/overview.js`, `lists.js`, `arrange.js`, `sorting.js`, `care.js`, `indexing.js`, `describe.js`, `search.js` | The pages of the stages |
| `public/access.js`, `waiting.js`, `admin-pages.js`, `people.js`, `print.js` | Access and Reference, approvals and flags, admin pages, printing |
| `public/jobs.js`, `volunteer.js`, `guides.js` | The Volunteer Program |
| `public/posts.js`, `posts-pages.js`, `richtext.js`, `editor.js`, `manual.js` | Programs, Bulletin, formatted text, the manual |
| `public/headings.js`, `heading-lists.js`, `heading-picker.js` | Subject headings |
| `public/collections.js` | Turns approved descriptions into CollectionBuilder's CSV |
| `screens.html` | The design of the intake, accession, manifest and box pages. `npm run build` makes `public/screens.js`. |
| `sheet/` | The script (`Code.gs`), its rights (`appsscript.json`), the import, the headings and the Sheet's window. `layout.json` is the layout the Sheet started with. |
| `site/` | Sign-in, the public forms, the Reading room, and the demo's stand-in for the Sheet |
| `tools/` | Builds the script, the website, the public pages and the demo, and gets and checks the public records |
| `collectionbuilder/` | The public pages: CollectionBuilder-CSV (MIT licence), set up for PLMA. Changes inside its own scripts are marked "PLMA". |
| `practice/` | Made-up samples, and the demo's copy of the manual without the admin chapters |
| `test/` | The checks, with a stand-in for Google |
| `src/`, `wrangler.jsonc`, `migrations/`, `migrations-photos/` | The Cloudflare version, on hold |

In `collectionbuilder/`, the map, the data downloads and outside logos were removed on purpose, because some records are sensitive and maps load from other companies' servers. Later collections get their pages from `_plugins/plma_collections.rb`.

## 19. Run it on your own computer

You need Node.js 22 or later. The website and demo also need Ruby 3.1 or later with Bundler.

```
npm ci
npm test                                      all the checks
npm run forms                                 the script, in sheet/build/
npm run build                                 after changing screens.html

cd collectionbuilder && bundle install && cd ..
npm run site                                  the website, in preview/
node tools/build-demo.mjs /plma-archives-system      the demo, in demo-out/
```

The public pages in `preview/` show the made-up samples. The best way to try the admin pages is the demo, because signing in works only at the live address. The pages expect to be in a folder called `plma-archives-system`:

```
mkdir -p /tmp/site/plma-archives-system
cp -r demo-out /tmp/site/plma-archives-system/demo
python3 -m http.server 8000 -d /tmp/site
```

Then open http://localhost:8000/plma-archives-system/demo/ . Building the demo replaces `preview/`, so build the website after it if you need both.

`sheet/build/`, `preview/`, `demo-out/` and the generated CSV files are not saved in the repository. The last ones can hold records.

## 20. Limits

- **Photos.** Reference photos are made smaller, to 1,600 pixels at most on the long side. This system is not storage for master scans.
- **Long answers.** An answer can have up to 4,000 characters, and formatted text up to 30,000.
- **Boxes.** Numbers go from 1 to 999 in each collection.
- **Google.** The script runs inside Google's daily limits for an ordinary account. A large number of records or users has not been tried.
- **Printing** uses the browser's own print window. Choose A4.

## 21. The Cloudflare version (on hold)

Another way to run the same pages, with a Cloudflare database in place of the Google Sheet. **It has never been run on a real Cloudflare account**, and it lacks what only the Sheet's script does, such as the separate roles and the public forms. Check the code before you rely on it.

Try it locally: `npm run build`, `npm run setup:local`, `npm run dev`, then http://localhost:8787/admin/ .

Put it online:

1. `npx wrangler login`, and choose the account.
2. `npm run deploy`. This makes two databases and writes their IDs in `wrangler.jsonc`. The admin pages stay closed until step 5.
3. `npm run setup:online` makes the tables.
4. In the Cloudflare dashboard, under Zero Trust, add a self-hosted Access application for the site's address with the path `admin`. Allow only the admins' email addresses. Do not use the one-click "Protect this Worker" button, which would also close the public pages.
5. Put the team name and the application's Audience (AUD) tag in `ACCESS_TEAM` and `ACCESS_AUD` in `wrangler.jsonc`, then run `npm run deploy` again.
6. `npm run publish` builds the public pages from the approved records and puts them online. It needs Ruby.
7. Test in a private window: public pages open, `/admin/` asks for a login, and an address that is not on the list is refused.

To move to another account, remove the two `database_id` values from `wrangler.jsonc`, run `npx wrangler logout`, and repeat the steps. The new site starts empty.

Free plan, as checked in December 2026: 50 people can sign in, 500 MB for each database and 5 GB in all, 100,000 requests a day, and 20,000 files for one site. One photo database holds about 1,500 reduced photos. Cloudflare asks for payment details for the free Access plan, although it does not charge.
