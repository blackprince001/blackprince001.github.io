import { createOrrery } from "./orrery-sdk.js";

// Page views, read at orrery.pkab.work. The key can only add events, so it is safe in the page.
// Local and preview builds send nothing, and the SDK needs HTTPS.
if (location.origin === "https://pkab.work") {
  const orrery = createOrrery({
    endpoint: "https://orrery.pkab.work",
    credential: "ork_ingest_9f78439f9f1248c4942a9d8dfb6cb62a87059a264a504061baa2de96439f4b52",
    projectId: "personal-website",
    environment: "production",
    sourceId: "web",
    storage: globalThis.localStorage,
    session: globalThis.sessionStorage,
  });
  // Sent at once: people often leave a page before the SDK's own five seconds are up.
  const count = () => {
    orrery.capture("page_viewed");
    void orrery.flush();
  };
  count();
  // Back and Forward can bring a page back whole, without running this file again.
  addEventListener("pageshow", (event) => {
    if (event.persisted) count();
  });
}
