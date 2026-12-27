import { watchActivities } from "./activities";
import { createOrrery } from "./orrery-sdk.js";

// Page views, clicks, posts read and what people do in them, seen at orrery.pkab.work. The key can only add events, so it is safe in the page.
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
    // Every link and button, by its name on the page. `data-orrery` gives a better name,
    // and `data-orrery-area` says which part of the page it is in.
    clicks: true,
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

  // Named activities: figures used, quizzes answered, videos watched and so on.
  watchActivities((kind, properties) => void orrery.capture(kind, { properties }));

  // A post is read when its end has been on screen, after at least a quarter of the time
  // its words take at 200 a minute. Scrolling straight to the bottom isn't reading.
  const post = document.querySelector<HTMLElement>("[data-post]");
  const body = post?.querySelector<HTMLElement>(".article-body");
  if (post && body) {
    const words = body.innerText.split(/\s+/).length;
    const enough = Math.max(10, (words / 200) * 60 * 0.25);
    let seconds = 0;
    let reachedEnd = false;
    const timer = setInterval(() => {
      if (document.hidden) return;
      seconds += 1;
      reachedEnd ||= body.getBoundingClientRect().bottom <= innerHeight;
      if (!reachedEnd || seconds < enough) return;
      clearInterval(timer);
      orrery.capture("page_read", { properties: { title: post.dataset.post, seconds } });
    }, 1000);
  }
}
