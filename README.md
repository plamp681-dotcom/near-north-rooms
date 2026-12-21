# Near North Rooms

A meeting finder for Chicago's Near North: Fullerton to Madison, Damen/Ashland to the lake.
It's a static site (plain HTML, CSS and JavaScript, no build step), hosted free on GitHub Pages,
with a free Supabase database for the "Add a meeting" queue.

## What's here

| Path | What it is |
| --- | --- |
| `index.html`, `css/app.css`, `js/` | The app: map, arrival board, filters, meeting details, add-a-meeting form, menu extras |
| `admin.html`, `js/admin.js` | Your private page for approving suggestions and editing community meetings |
| `js/config.js` | Settings: Supabase keys, helpline number, visit counter, service area |
| `data/meetings.json` | The meeting list (Meeting Guide format). Empty = the app shows demo data with a banner |
| `data/demo-meetings.json` | Made-up meetings for testing (`scripts/make_demo.py`) |
| `scripts/build_meetings.py` | Builds `data/meetings.json` from CASO's list (a feed URL or a saved file) |
| `data/ma-meetings.json`, `scripts/build_ma_meetings.py` | Marijuana Anonymous tab: MA's in-person meetings in Chicago, plus its online, phone and text-chat meetings worldwide, from marijuana-anonymous.org |
| `.github/workflows/update-meetings.yml` | Runs both scripts every night |
| `supabase/schema.sql` | Database tables and security rules |
| `js/tenth.js` | 10th Step buddy (Ollie the owl): nightly review, spot checks, check-ins. Everything stays on the visitor's phone |
| `resources/` | 4th Step guide (HTML) and worksheet (Excel, rebuilt by `scripts/make_fourth_step.py`) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Install-to-home-screen and offline support |

## Run it on your computer

```powershell
python -I scripts/serve.py
```

Then open http://127.0.0.1:5173. Offline support is off on your own computer unless you add `?sw=1` to the address.

## Getting the real meeting list

CASO's site (chicagoaa.org) blocks automated downloads, so the app can't copy it by itself. Two options:

1. **Ask CASO for feed access (best).** Their meeting software can share a Meeting Guide feed. Ask for the feed URL and permission to use it. Then add it in GitHub under Settings → Secrets and variables → Actions as `CASO_FEED_URL`, and the nightly job keeps the list current.
2. **Save it by hand.** Open CASO's meeting feed in your own browser, save it as `data/import/caso.json`, then run:
   ```powershell
   python -I scripts/build_meetings.py --file data/import/caso.json
   ```

## Turning on "Add a meeting"

1. Create a free project at supabase.com.
2. In the SQL Editor, paste all of `supabase/schema.sql` and run it, then do the same with `supabase/events.sql` (Fellowship & Events and Service), `supabase/sponsors.sql` (sponsorship cards and private notes) and `supabase/feedback.sql` (the private Comments, feedback & suggestions form in the menu, which you read under Feedback on the admin page).
3. In Authentication → Providers → Email, turn off **Allow new users to sign up**.
4. In Authentication → Users, add yourself with an email and password.
5. In the SQL Editor, make yourself the admin:
   ```sql
   insert into admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
6. In Project Settings → API, copy the **Project URL** and the **anon public** key into `js/config.js`.

Then sign in at `/admin.html` to approve or reject suggestions.

## Publishing an update

Run `python -I scripts/bump.py` before committing. It stamps one version number on every script and stylesheet, so browsers never mix an old file with a new one right after an update.

## Put it online (GitHub Pages)

1. Create a GitHub repository and push this folder.
2. In the repository's Settings → Pages, choose "Deploy from a branch", branch `main`, folder `/ (root)`.
3. The app goes live at `https://<your-username>.github.io/<repo-name>/`.

## Before launch

- [ ] Check the helpline number in `js/config.js`. It's set to (312) 346-1475.
- [ ] Real meeting data is in `data/meetings.json` (the demo banner disappears by itself).
- [ ] Supabase keys are in `js/config.js`.
- [ ] Optional: create a free GoatCounter site and put its code in `js/config.js` for cookieless visit counts.
- [ ] The map is drawn from OpenFreeMap vector tiles (free, no key), recoloured in `js/basemap.js`. If that's ever unavailable the app falls back to OpenStreetMap picture tiles, which are meant for light use.

## Fonts

Jost, Josefin Sans and Great Vibes are stored in `fonts/` (both under the SIL Open Font License), so visitors' browsers never contact a font service.

## Privacy

No accounts for visitors and no tracking. Favorites and the sobriety date stay in the visitor's browser.
Suggestions can include an optional email, and only admins can read it.
