# SG Reel-Time

**When is it a good time to fish in Singapore?** Open the app and see.

### [Open the app: sg-reel-time.vercel.app](https://sg-reel-time.vercel.app)

Free, no ads, nothing for sale. A personal hobby project, not linked to any agency, club or other fishing app.

<p>
  <img src="docs/banner-day.webp" width="49%" alt="An otter family fishing off a jetty by day, with a red fish jumping on the line">
  <img src="docs/banner-night.webp" width="49%" alt="The same otter family at night, under the moon">
</p>

The picture changes from day to night with the real time in Singapore.

## How it works

1. **Check the best time.** Pick your spot and day. Green means a good time now.
2. **Snap your fish.** Tap the red camera, choose the fish and save.
3. **Keep your book.** Sign in with Google to open it on any phone, or carry on without signing in.

| Forecast | Tide and weather | Spots | Fish book |
| :---: | :---: | :---: | :---: |
| <img src="docs/forecast.webp" width="200" alt="The forecast page for Bedok Jetty"> | <img src="docs/tide.webp" width="200" alt="Tide graph in metres with lightning, wind and rain"> | <img src="docs/map.webp" width="200" alt="A drawn map of the six fishing spots"> | <img src="docs/book.webp" width="200" alt="The fish book, with 153 fish to find"> |

- **Forecast:** six spots, with tide heights and live wind, rain and lightning. Bedok Jetty and Labrador also get a best time. The other four don't have enough proof for one yet.
- **Fish book:** 153 fish to find, with pages that turn like paper. Your own photos go in it, and you can swipe through repeat catches.
- **Leaderboard:** nicknames only, and only if you choose to join.
- **Sign-in is optional.** The app saves a scrambled copy of your Google account number, not your name or email. A backup code works too.

**Be careful with it.** Best times are guesses from past catches, not promises. Always check the sky and the sea yourself, and never eat or handle a fish because the app named it.

## Run your own copy

<details>
<summary>NAS, Docker, Vercel or a Windows PC</summary>

The fish helper guesses the fish from your photo. It only runs on a home copy, not on the live app. It got 56% right on its first guess and 76% in its top three, on 400 photos from Singapore.

Google sign-in only works on the addresses listed in `app/public/signin.js`. For your own copy, make a Google client ID and put it there with your address. Without it, the sign-in button stays hidden and book codes still work.

### Run it on a NAS or server (Docker)

Needs Docker, about 5 GB of free disk and ideally 8 GB of memory. **This Docker setup is new and hasn't been tried on a real NAS yet.**

1. Copy this folder to the NAS.
2. In a terminal in this folder, run `docker compose up -d --build`. The first time takes a while.
3. Open `http://<NAS address>:4180` on the same Wi-Fi.
4. For the web address, run `docker compose logs link` and look for `trycloudflare.com`. **Anyone with it can open the app.** It changes when the link restarts. To stay on your own Wi-Fi only, delete the `link` part of `docker-compose.yml`.
5. To add the fish helper, run this once. It downloads 1.7 GB.

   `docker compose exec app /opt/fish/bin/python fishid/setup.py`

Without step 5 everything works, but people type the fish name themselves.

Books and photos live in the Docker volume called `keep`. **Don't run `docker compose down -v`, it deletes them.** Whoever runs the app can open everyone's photos and logs, so tell your users.

### Run it on Vercel

Live copy: https://sg-reel-time.vercel.app

Every push to `main` runs the tests and then updates the live copy (`.github/workflows/deploy.yml`). It needs a Vercel token for the project, saved as the `VERCEL_TOKEN` secret in the GitHub repo.

To set up your own copy, run `vercel link` from the `app` folder, then `vercel deploy --prod`. The forecast works straight away. Saving books, photos and trips needs a [Turso](https://turso.tech) database, because Vercel keeps no files: run `vercel integration add tursocloud`, check that `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set, and deploy again. Until then the app refuses to save instead of losing anything.

Different from the home version:

- There's no fish helper, so people type the fish name.
- The old-photo and pasted-post pages are read only, because anyone could reach them.
- Weather is fetched when someone opens the app, and there's no 24-hour rain total.

### Other online hosts

Pick a host that runs a Dockerfile all the time and gives you a **persistent disk** (also called a volume). Mount it at `/keep`, and make sure the `node` user can write to it. Without that disk, every restart deletes people's books. The fish helper needs about 2 GB of memory while running, and more during setup. To save money, remove its block from the `Dockerfile` and people type the fish name instead.

### Run it on a Windows PC

Install [Node.js](https://nodejs.org) 22.13 or newer, then double-click `Start SG Reel-Time.bat`.

</details>

## For developers

<details>
<summary>Code, tests and how the pictures were made</summary>

`cd app`, then `node --test`. No packages to install and no build step. Tide data runs out on 7 January 2028. `app/tools/make_tides.py` shows how it was made. To hide or rename someone on the leaderboard, run `node tools/book.mjs`. That only changes the home copy. For the online copy, run SQL in the Turso dashboard: `SELECT id, nickname FROM books;` then `UPDATE books SET show=0 WHERE id=3;`.

| Where | What |
| --- | --- |
| `app/server.js`, `app/api/index.js` | Start the app at home, or on Vercel |
| `app/lib/http` | Requests: routes, files, limits |
| `app/lib` | Databases, weather, fish helper, catch records |
| `app/public/*.js` | Tide, forecast and calendar rules, shared by the page and the server |
| `app/public/forecast`, `book`, `ui`, `css` | The pages |
| `art` | Source of the pictures |
| `docs` | Pictures on this page |

The moving banner is one drawing, by day and by night, in `art/banner`. Run `python build.py day night` there to cut it into parts, then copy `out` to `app/public/art/banner`. `app/public/ui/banner.js` moves them.

The earlier pictures, including the striped fish still used in the app, are 3D models. The dock, HDB blocks and tackle box are [CDCAD](https://github.com/MilkmanAbi/CDCAD) recipes in `art/cad`. The otter, the striped fish, trees, water and book fish are Blender scripts in `art/blender`. `BLENDER=/path/to/blender sh art/blender/render.sh` makes them all again.

The fish in the book are drawn in code, in `app/public/book/fish-art.js`: one body shape and a set of colours and markings for each of the 153 fish. The paper grain and torn edges come from `art/paper/make.py`. The sounds are made in the browser by `app/public/ui/sound.js`, so there are no sound files.

</details>

## Credits

Sign-in: Google. Weather: NEA through data.gov.sg, and Open-Meteo. Map: OneMap and Leaflet. Fish names: iNaturalist. Fish helper: BioCLIP 2 by Imageomics (MIT). Photo details: exifr (MIT). Turning pages: StPageFlip (MIT). Font: Fredoka (SIL Open Font License).
