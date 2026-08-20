# OneProfile

Consumer-owned identity for South Africa. Build one verified profile — ID, address, employment, banking, documents — and apply to any bank, insurer or telco in under 5 minutes.

This repository holds the public funnel: a static landing page at [`index.html`](index.html).

## Preview locally

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080
```

Then visit [http://localhost:8080](http://localhost:8080).

The **Start free** form validates email on the client and stores waitlist entries in `localStorage` until a backend is wired up.

## Publish

Enable GitHub Pages on this repo (Settings → Pages → Deploy from branch, folder `/`) to serve the landing page from `index.html`.
