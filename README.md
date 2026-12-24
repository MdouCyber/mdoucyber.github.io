# HANANA VISION corporate website

A lightweight, dependency-free multilingual corporate website. French is the default; the language switcher provides complete French, English and Arabic content with right-to-left layout for Arabic.

## Run locally

The site uses clean locale URLs (`/fr`, `/en`, `/ar`) and client-side navigation. Run `python server.py`, then open `http://localhost:8000/fr/`. No package installation is needed. At the domain root, the site chooses French unless a visitor previously selected a language; it does not use IP location.

Course prices, dates, the WhatsApp number and social links are in `settings.js`, which can be edited directly on GitHub.

After editing `app.js`, `settings.js` or `index.html`, run `node tools/build.js .` to refresh the generated pages, then `node --test` to check the site. To produce the files for a host, run `node tools/build.js <folder> https://your-address` and upload that folder. See `PROJECT-PLAN.md` for architecture, risks, security and deployment.

## Content and contact

All visible copy is grouped by language in the `site` dictionary at the top of `app.js`. Add or update a translation in each locale together so the versions remain complete. Company facts and contact details in the dictionary follow the supplied brief. Project cards are explicitly labeled as areas of work; they do not claim completed projects. CodeXtreme and ChadNova are described only as mentioned collaborations.

The contact form opens the visitor’s email application until a Formspree form id is set in `formId` in `settings.js`; after that it sends messages directly. Setup steps are in `HANDOFF.md`.

## SEO and deployment notes

Each page is generated with its own language, title, description, canonical URL, language alternates and content. The GitHub Pages workflow inserts the real site address when publishing. Social profiles, street address, precise map coordinates, project records, and email delivery credentials were not supplied and are not fabricated.

Inter, Sora and Noto Sans Arabic are served from `fonts/` under the SIL Open Font License.
