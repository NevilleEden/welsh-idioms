# Idiomau Cymraeg · Welsh idioms

A small static site for learners of (mostly northern) Welsh: random flashcards, browse by topic, search in Welsh or English, and audio for every idiom and example from Bangor University's techiaith text-to-speech service.

## How it works

- `index.html`, `styles.css`, `app.js`: the whole front end. No build step, no framework.
- `data/idioms.json`: the idiom library (98 entries). Licence CC BY-SA 4.0, because some meanings come from Wiktionary. Every entry cites its sources.
- `api/speak.js`: a Vercel serverless function that fetches audio from `https://api.techiaith.cymru/speak/v3/api/piper` (free, no key, "fair and sensible" usage). It only accepts phrases that are in the library (`api/_allowed.json`), and Vercel's CDN caches each clip so techiaith is asked for each phrase only once.
- `icons/`, `manifest.webmanifest`: the home-screen icon for iPhone and Android.

## Updating the idioms

1. Replace `data/idioms.json` with the new version.
2. Run `python3 scripts/build-allowed.py` so the speech proxy accepts the new phrases.
3. Commit and push. Vercel redeploys automatically.

## Credits

- Speech: Uned Technolegau Iaith (Language Technologies Unit), Prifysgol Bangor University, https://techiaith.cymru/
- Meanings: Wiktionary (CC BY-SA 4.0, via kaikki.org) and the other sources cited per entry.
