# SG Reel-Time

> https://sg-reel-time.vercel.app/

A free hobby app for people who fish in Singapore. No ads, nothing for sale. Not linked to any agency, club or other fishing app.

![The moving logo](logo.gif)

![The main screen](screenshot.png)

- **Forecast:** the next high tide window at each spot, with live wind, rain and lightning.
- **Snap a fish:** take a photo, and the app fills in the date, time, spot and its best guess at the fish.
- **Fish book, log and leaderboard:** no email or password, just a book code.

**Be careful with it.** Best times are guesses from past catches, not promises. The fish helper got 56% right on its first guess and 76% in its top three, on 400 photos from Singapore. Never eat or handle a fish because the app named it.

## Run it on a NAS or server (Docker)

Needs Docker, about 5 GB of free disk and ideally 8 GB of memory. **This Docker setup is new and hasn't been tried on a real NAS yet.**

1. Copy this folder to the NAS.
2. In a terminal in this folder, run `docker compose up -d --build`. The first time takes a while.
3. Open `http://<NAS address>:4180` on the same Wi-Fi.
4. For the web address, run `docker compose logs link` and look for `trycloudflare.com`. **Anyone with it can open the app.** It changes when the link restarts. To stay on your own Wi-Fi only, delete the `link` part of `docker-compose.yml`.
5. To add the fish helper, run this once. It downloads 1.7 GB.

   `docker compose exec app /opt/fish/bin/python fishid/setup.py`

Without step 5 everything works, but people type the fish name themselves.

Books and photos live in the Docker volume called `keep`. **Don't run `docker compose down -v`, it deletes them.** Whoever runs the app can open everyone's photos and logs, so tell your users.

## Run it on Vercel

Live copy: https://sg-reel-time.vercel.app

Every push to `main` runs the tests and then updates the live copy (`.github/workflows/deploy.yml`). It needs a Vercel token for the project, saved as the `VERCEL_TOKEN` secret in the GitHub repo.

To set up your own copy, run `vercel link` from the `app` folder, then `vercel deploy --prod`. The forecast works straight away. Saving books, photos and trips needs a [Turso](https://turso.tech) database, because Vercel keeps no files: run `vercel integration add tursocloud`, check that `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set, and deploy again. Until then the app refuses to save instead of losing anything.

Different from the home version:

- There's no fish helper, so people type the fish name.
- The old-photo and pasted-post pages are read only, because anyone could reach them.
- Weather is fetched when someone opens the app, and there's no 24-hour rain total.

## Other online hosts

Pick a host that runs a Dockerfile all the time and gives you a **persistent disk** (also called a volume). Mount it at `/keep`, and make sure the `node` user can write to it. Without that disk, every restart deletes people's books. The fish helper needs about 2 GB of memory while running, and more during setup. To save money, remove its block from the `Dockerfile` and people type the fish name instead.

## Run it on a Windows PC

Install [Node.js](https://nodejs.org) 22.13 or newer, then double-click `Start SG Reel-Time.bat`.

## For developers

`cd app`, then `node --test`. No packages to install and no build step. Tide data runs out on 7 January 2028. `app/tools/make_tides.py` shows how it was made. To hide or rename someone on the leaderboard, run `node tools/book.mjs`. That only changes the home copy. For the online copy, run SQL in the Turso dashboard: `SELECT id, nickname FROM books;` then `UPDATE books SET show=0 WHERE id=3;`.

| Where | What |
| --- | --- |
| `app/server.js`, `app/api/index.js` | Start the app at home, or on Vercel |
| `app/lib/http` | Requests: routes, files, limits |
| `app/lib` | Databases, weather, fish helper, catch records |
| `app/public/*.js` | Tide, forecast and calendar rules, shared by the page and the server |
| `app/public/forecast`, `book`, `ui`, `css` | The pages |
| `art` | Source of the pictures |

The moving banner is one drawing, by day and by night, in `art/banner`. Run `python build.py day night` there to cut it into parts, then copy `out` to `app/public/art/banner`. `app/public/ui/banner.js` moves them.

The earlier pictures, including the striped fish still used in the app, are 3D models. The dock, HDB blocks and tackle box are [CDCAD](https://github.com/MilkmanAbi/CDCAD) recipes in `art/cad`. The otter, the striped fish, trees, water and book fish are Blender scripts in `art/blender`. `BLENDER=/path/to/blender sh art/blender/render.sh` makes them all again.

The fish in the book are drawn in code, in `app/public/book/fish-art.js`: one body shape and a set of colours and markings for each of the 153 fish. The paper grain and torn edges come from `art/paper/make.py`. The sounds are made in the browser by `app/public/ui/sound.js`, so there are no sound files.

## Credits

Weather: NEA through data.gov.sg, and Open-Meteo. Map: OneMap and Leaflet. Fish names: iNaturalist. Fish helper: BioCLIP 2 by Imageomics (MIT). Photo details: exifr (MIT). Turning pages: StPageFlip (MIT). Font: Fredoka (SIL Open Font License).
