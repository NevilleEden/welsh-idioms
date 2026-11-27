// Runs as Vercel's build command: writes version.json with the build time and commit,
// which the footer shows. Vercel sets the VERCEL_GIT_* variables for Git deployments.
const fs = require("fs");
const v = {
  built: new Date().toISOString(),
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7),
  data: JSON.parse(fs.readFileSync("data/idioms.json", "utf8")).meta.version,
};
fs.writeFileSync("version.json", JSON.stringify(v));
console.log("version.json", v);
