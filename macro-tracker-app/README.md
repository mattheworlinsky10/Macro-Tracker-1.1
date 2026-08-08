# Macro Tracker

A React + Vite + Tailwind app. Data is stored in the browser's `localStorage`,
prefixed under `macro-tracker:`.

## Run locally

```
npm install
npm run dev
```

## Deploy on Netlify

Push this repo to GitHub, then in Netlify: "Add new site" → "Import an
existing project" → pick this repo. Build settings are already defined in
`netlify.toml` (`npm run build`, publish `dist`), so Netlify should pick
them up automatically — just confirm and deploy.

## Notes

- Data lives only in the browser that used the app — it won't sync across
  devices, and clearing that browser's site data will erase it.
- Redeploying new code is safe for existing data as long as the storage key
  names in `src/App.jsx` (the `storageGetJSON` / `storageSetJSON` calls)
  aren't changed.
