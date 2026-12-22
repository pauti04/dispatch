# Dispatch · Tech — Chrome new-tab extension

Every new tab opens the latest public Dispatch edition.

## Install (unpacked)

1. Open `chrome://extensions/`
2. Toggle **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this `extension/` folder
5. Open a new tab

## Configure

With no settings, the extension reads the public editions: first from the repository's `editions` branch, then from the copy bundled with the site. To use your own backend, click **Settings** in the masthead and paste its URL (e.g. `https://your-dispatch.onrender.com`). Leave the field empty to go back.

The URL is kept in localStorage, scoped to the new-tab page.

## Notes

- Manifest v3.
- No tracking and no sign-in.
