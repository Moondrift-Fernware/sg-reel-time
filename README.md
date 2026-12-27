# SG Reel-Time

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

## Online hosts

**Vercel, Netlify and similar won't work with this version.** The app saves books and photos to files on its own disk, checks the weather in the background and runs a separate fish helper. Those hosts don't keep files between visits or leave a program running.

Pick a host that runs a Dockerfile all the time and gives you a **persistent disk** (also called a volume). Mount it at `/keep`, and make sure the `node` user can write to it. Without that disk, every restart deletes people's books. The fish helper needs about 2 GB of memory while running, and more during setup. To save money, remove its block from the `Dockerfile` and people type the fish name instead.

## Run it on a Windows PC

Install [Node.js](https://nodejs.org) 22.13 or newer, then double-click `Start SG Reel-Time.bat`.

## For developers

`cd app`, then `node --test`. No packages to install. The app is plain JavaScript in `app/public`, with the server in `app/server.js`. Tide data runs out on 7 January 2028. `app/tools/make_tides.py` shows how it was made. To hide or rename someone on the leaderboard, run `node tools/book.mjs`.

## Credits

Weather: NEA through data.gov.sg, and Open-Meteo. Map: OneMap and Leaflet. Fish names: iNaturalist. Fish helper: BioCLIP 2 by Imageomics (MIT). Photo details: exifr (MIT). Font: Fredoka (SIL Open Font License).
