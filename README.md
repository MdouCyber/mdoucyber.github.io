# HANANA VISION corporate website

A lightweight, dependency-free multilingual corporate website. French is the default; the language switcher provides complete French, English and Arabic content with right-to-left layout for Arabic.

## Run locally

The site uses clean locale URLs (`/fr`, `/en`, `/ar`) and client-side navigation. Run `python server.py`, then open `http://localhost:8000/fr/`. No package installation is needed. The included `server.py` provides the route fallback for local preview. At the domain root, the site chooses French unless a visitor previously selected a language; it does not use IP location.

Deploy `index.html`, `app.js`, `styles.css`, `robots.txt` and `sitemap.xml` at the site root. `_redirects` and `vercel.json` provide SPA route fallback examples for Netlify and Vercel. Replace `https://hananavision.com` in `index.html`, `app.js` and `sitemap.xml` if the public domain differs.

## Content and contact

All visible copy is grouped by language in the `site` dictionary at the top of `app.js`. Add or update a translation in each locale together so the versions remain complete. Company facts and contact details in the dictionary follow the supplied brief. Project cards are explicitly labeled as areas of work; they do not claim completed projects. CodeXtreme and ChadNova are described only as mentioned collaborations.

The contact form validates required fields, includes a honeypot, and prepares an email in the visitor’s email application addressed to `hananavisionltd@gmail.com`. It does not pretend to submit a message to a server. For direct delivery from the website, configure a server-side email provider and replace the `mailto:` form handler with a protected endpoint; keep provider credentials in server environment variables.

## SEO and deployment notes

Page title and description, Open Graph fields, canonical URL and language alternates are updated for the selected locale and page. `sitemap.xml` includes locale home pages with language alternates; add each public page URL when deploying a static host that serves generated or rewritten routes. The sample public domain is a placeholder and must be changed before launch. Social profiles, street address, precise map coordinates, project records, and email delivery credentials were not supplied and are not fabricated.

The site loads DM Sans, Manrope and Noto Sans Arabic from Google Fonts. For offline or self-hosted font delivery, place licensed font files on the site and change the stylesheet link in `index.html`.
