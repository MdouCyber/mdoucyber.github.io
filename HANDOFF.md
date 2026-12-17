# HANANA VISION Website — Handoff Notes

This note is for continuing the site in another coding assistant (including Claude). The site lives in `C:\Users\admin\Documents\HV document`.

## Current state

- A dependency-free, static corporate website is implemented.
- The project has its own nested Git repository on branch `main`; it is isolated from the separate Git repository at `C:\Users\admin\Documents`.
- The first commit is `3698313` (`Prepare HANANA VISION site for GitHub Pages`).
- No GitHub remote is configured. The site has not been pushed, deployed, or published.
- GitHub Pages files are prepared, including a workflow at `.github/workflows/pages.yml` and physical index files for all 15 locale/page routes.
- The configured Git identity suggests the GitHub handle `MahamadYoussoufDjibrine`, but the owner has not confirmed it. Do not assume this is the intended publishing account without confirmation.

## Files and structure

- `index.html` — shared HTML shell, fonts, static metadata, language controls, and mount points.
- `app.js` — all page rendering, localized content, locale switching, preference storage, and the mailto-based contact form.
- `styles.css` — responsive visual system, cards, forms, mobile navigation, and Arabic RTL adjustments.
- `fr/`, `en/`, `ar/` — locale route folders. Each contains a home `index.html` and route folders for `about`, `services`, `projects`, and `contact`. These use the shared root assets and render according to the URL.
- `sitemap.xml`, `robots.txt` — search-engine files. Sitemap currently lists the 15 localized routes and language alternates.
- `.github/workflows/pages.yml` — GitHub Actions workflow to deploy the repository contents to GitHub Pages on pushes to `main`.
- `.nojekyll` — tells GitHub Pages not to run Jekyll processing.
- `server.py` — small Python standard-library preview server with route fallback.
- `_redirects`, `vercel.json` — fallback examples for Netlify and Vercel; GitHub Pages uses the physical locale route folders instead.
- `README.md` — setup, content, contact form and deployment notes.

## Languages and behavior

- French (`fr`) is the default.
- English (`en`) and Arabic (`ar`) are provided in dictionaries in `app.js`.
- The visible language control uses native names: Français, English, العربية.
- Selecting a language keeps the visitor on the corresponding page and stores the selection in `localStorage`.
- At `/`, the site uses the saved selection or French. It does not use IP geolocation.
- Arabic sets `lang="ar"` and `dir="rtl"`, uses Noto Sans Arabic, and has RTL-specific layout rules. French and English use LTR.
- Company names, CodeXtreme and ChadNova, remain in Latin script as proper names.
- The translations reflect the supplied brief. No clients, awards, certifications, exact street address, or completed projects were invented. Project cards are labeled as areas of work and detailed projects remain to be confirmed.

## Run locally

From PowerShell:

```powershell
cd 'C:\Users\admin\Documents\HV document'
python server.py
```

Open `http://localhost:8000/fr/`. Other routes include `/en/services/` and `/ar/contact/`. No dependency installation is needed.

## Contact form behavior

The form validates required fields, has a honeypot field, and creates an email addressed to `hananavisionltd@gmail.com` in the visitor’s default email application. The visitor must send it themselves. There is no server-side form endpoint and the site does not claim that a message was delivered. For direct web submission, add a server-side email provider, validate again on the server, keep credentials in environment variables, and replace the `mailto:` submit handler.

## GitHub Pages publishing still required

1. Confirm the GitHub username and that a public site under that account is intended.
2. Create a public repository named `<username>.github.io` for a root GitHub Pages URL. The session had no `gh` CLI, authenticated GitHub session, or remote configured, so the repository could not be created or pushed here.
3. Replace the sample domain `https://hananavision.com` wherever it appears in `index.html`, `app.js`, `sitemap.xml`, and `README.md` with `https://<username>.github.io` (or the eventual custom domain). Update every localized canonical and hreflang URL consistently.
4. Add the remote and push the existing `main` branch:

```powershell
git remote add origin https://github.com/<username>/<username>.github.io.git
git push -u origin main
```

5. In the repository’s GitHub Pages settings, choose GitHub Actions as the deployment source if it is not selected automatically. Check the Actions run and then visit `https://<username>.github.io/`.
6. Verify all 15 routes and language switching on desktop and mobile. Test the contact form with an installed mail application. Configure a custom domain only if the company supplies and controls one.

Do not add a token, password, or other secret to the repository. Use Git Credential Manager or GitHub’s sign-in flow for authentication.

## SEO and implementation limitations to review

- Page titles, descriptions, Open Graph fields, canonicals, and alternates are changed by `app.js` after the browser loads the page. The shared initial HTML has French defaults. Google can render JavaScript, but this is weaker than prerendering localized HTML. For stronger indexing, have the next developer generate locale/page-specific HTML metadata and content at build time or migrate to an SSR/static-generation framework after reviewing its installed/current docs.
- The current domain in the metadata and sitemap is a placeholder until the GitHub username or real domain is confirmed.
- Structured data describes the company using the supplied public email, phones, and city only. It intentionally contains no street address, business hours, ratings, or unsupported claims.
- Fonts load from Google Fonts, so Arabic/Latin font fallback applies offline. For a low-bandwidth deployment, consider self-hosting properly licensed font files.
- No logo or brand image was supplied in the repository, so the site uses a text-based HV mark and abstract CSS/SVG artwork.

## Checks already run

- `node --check app.js` passed.
- A temporary local server returned HTTP 200 for `/fr/`, `/en/services/`, `/ar/contact/`, `/app.js`, and `/sitemap.xml`.
- The sitemap contains 15 route entries.
- A visual desktop/mobile browser review was not completed because the available browser helper failed to start in this session. Recheck layout visually before launch.
