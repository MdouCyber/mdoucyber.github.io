# HANANA VISION website: project plan

## 1. Understanding the needs

- **Purpose:** present HANANA VISION (consulting, digital solutions, training, project management) and bring in enquiries by email or phone.
- **Audience:** businesses, institutions, universities, development organizations and entrepreneurs in Chad and beyond, often on phones and slow connections.
- **Must have:** French by default, complete English and Arabic versions, right-to-left Arabic, and no unconfirmed clients, projects or partnerships.
- **Still to be supplied by the company:** a company domain if wanted, confirmed projects, the exact role of CodeXtreme and ChadNova. The logo has been supplied and is in use.

## 2. Architecture

- A static site with no database, server code or installed packages.
- `app.js` holds all text and page layouts. `index.html` is the shared page frame. `styles.css` holds the design.
- `tools/build.js` runs `app.js` to write 15 complete pages (3 languages x 5 pages), `404.html`, `sitemap.xml` and `robots.txt`. Pages can therefore be read without JavaScript and indexed in their own language.
- After editing `app.js` or `index.html`, run `node tools/build.js .`. Do not edit the generated pages by hand.

## 3. Risks

| Risk | Effect | Response |
|---|---|---|
| Web address changes later | Search engines are sent to the old site | The publishing workflow inserts the real address |
| Visitor has no email application | The form cannot send an enquiry | Direct sending through Formspree is built and needs a form id; phone and email stay visible |
| Form service down or monthly limit reached | A message is not delivered | The visitor keeps their text and is offered email instead |
| Email and phone numbers are public | Spam | Accepted: visitors need them. Use the mailbox's spam filter |
| Google Fonts slow or unavailable | Text appears in a fallback font | The site stays readable; fonts can be hosted with the site later |
| Languages drift apart after edits | Missing or mixed text | A test fails if a language lacks a field |
| Publishing account lost | The site cannot be updated | Company should own the account and turn on two-step sign-in |

## 4. Tests

Run `node --test` (Node 22 or later). The tests cover translation completeness, page language and titles, both colour themes, the theme button, the language switcher, the phone side menu, reading without JavaScript, links, sitemap, web address, security policy, blocked storage and up-to-date pages. They also run before every publication; a failure stops it.

Check by hand before launch: send an enquiry through the form on a phone and a computer, and have a fluent speaker read each language.

## 5. Features

Done: five pages in three languages, a language button that shows the current language and lists the other two, light and dark themes (follows the device until the visitor chooses, then remembers), a side menu on phones and tablets under 960px, links to each service, contact form with validation, not-found page, browser-tab icon, search-engine data.

Done as well: company logo in the header and footer, tab icon and social-sharing picture, colours taken from the logo.

Possible later: confirmed project profiles.

## 6. Security

- A content security policy allows only the site's own scripts, Google Fonts styles and font files, and messages to Formspree.
- The site has no accounts, cookies or tracking. The language and theme choices are saved only in the visitor's browser. Once direct sending is on, Formspree receives and keeps contact messages, and the form says so.
- Only public files are published. Never add passwords or keys to the project.
- GitHub Pages cannot send custom security headers, so protection against the site being framed by another site is not available there.
- In the GitHub Pages settings, turn on "Enforce HTTPS".

## 7. Deployment

Published with GitHub Pages at https://mahamadyoussoufdjibrine.github.io/ on every push to `main`. Details are in `HANDOFF.md`. To undo a bad release, revert the commit and push; the previous version is rebuilt.
