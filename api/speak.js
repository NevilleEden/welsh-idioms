// Speech proxy for Bangor University's techiaith TTS API (https://api.techiaith.cymru/).
// Why a proxy: CORS on the API is undocumented, and routing through here lets Vercel's
// CDN cache each clip, so each phrase is fetched from techiaith once rather than on every tap
// (their service is free with "fair and sensible" usage limits).
// Only texts from the idiom library are accepted, so this can't be used as an open TTS relay.
const allowed = new Set(require("./_allowed.json"));

const VOICES = new Set(["benyw-gogledd-pro", "gwryw-gogledd-pro", "benyw-deheuol-pro"]);
const API = "https://api.techiaith.cymru/speak/v3/api/piper";

module.exports = async (req, res) => {
  const text = String((req.query && req.query.text) || "").trim();
  const voice = String((req.query && req.query.voice) || "benyw-gogledd-pro");

  if (!allowed.has(text)) {
    res.status(400).json({ error: "Only phrases from the idiom library can be spoken." });
    return;
  }
  if (!VOICES.has(voice)) {
    res.status(400).json({ error: "Unknown voice." });
    return;
  }

  const url = `${API}?${new URLSearchParams({ text, speaker_id: voice, model: "piper-cy" })}`;
  try {
    const r = await fetch(url, { headers: { Accept: "audio/wav" } });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      res.setHeader("Cache-Control", "no-store");
      res.status(502).json({ error: `techiaith returned ${r.status}`, detail: body.slice(0, 300) });
      return;
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader("Content-Type", r.headers.get("content-type") || "audio/wav");
    // Cache at Vercel's edge for a year and in the browser for a week.
    res.setHeader("Cache-Control", "public, max-age=604800, s-maxage=31536000, immutable");
    res.status(200).send(buf);
  } catch (e) {
    res.setHeader("Cache-Control", "no-store");
    res.status(502).json({ error: "Could not reach techiaith", detail: String(e).slice(0, 300) });
  }
};
