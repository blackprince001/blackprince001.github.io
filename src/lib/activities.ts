/* Names what people do, beyond opening pages and pressing links.
   To name something new, put data-activity="project_visited" and data-activity-name="Fiha" on
   a link or button, or call activity() from a component. Orrery adds each new kind to its
   catalog the first time it arrives. */

type Details = Record<string, string | number | boolean>;
export type Activity = { kind: string; details: Details };

const CHANNEL = "site:activity";

/** For components. Nothing happens where activities aren't recorded, such as local builds. */
export function activity(kind: string, details: Details) {
  dispatchEvent(new CustomEvent<Activity>(CHANNEL, { detail: { kind, details } }));
}

/** Quizzes and code boxes report for themselves, so they aren't figures. */
const FIGURE = ".interactive-island:not(:has(.quiz, .code-runner))";
const CONTROLS = "button, input, select, textarea, canvas, svg, [role=gridcell], [role=slider]";

export function watchActivities(record: (kind: string, details: Details) => void) {
  addEventListener(CHANNEL, (event) => {
    const { kind, details } = (event as CustomEvent<Activity>).detail;
    record(kind, details);
  });

  for (const type of ["click", "auxclick"] as const) {
    document.addEventListener(type, (event) => {
      if (!event.isTrusted || (type === "auxclick" && event.button !== 1)) return;
      const element = (event.target as Element).closest<HTMLElement>("[data-activity]");
      if (!element) return;
      const { activity: kind = "", activityName: name = "", activityTo: to } = element.dataset;
      record(kind, { name, ...(to && { to }) });
    }, true);
  }

  // Each figure counts once a page. A finger scrolling past ends in pointercancel, so it doesn't.
  const used = new Set<Element>();
  const useFigure = (event: Event) => {
    const target = event.target as Element;
    if (!event.isTrusted || !target.closest?.(CONTROLS)) return;
    // Tabbing through a figure isn't using it.
    if (event instanceof KeyboardEvent && /^(Tab|Shift)$/.test(event.key)) return;
    const figure = target.closest(FIGURE);
    if (!figure || used.has(figure)) return;
    used.add(figure);
    record("figure_used", { name: figure.getAttribute("aria-label") ?? "Figure" });
  };
  for (const type of ["pointerup", "change", "keyup"]) document.addEventListener(type, useFigure, true);

  // Games inside a post are other sites. All this page can tell is that someone went into one.
  const played = new Set<Element>();
  addEventListener("blur", () => setTimeout(() => {
    const game = document.activeElement;
    if (!(game instanceof HTMLIFrameElement) || !game.closest(".article-body") || played.has(game)) return;
    played.add(game);
    record("game_played", { name: game.title });
  }));

  watchVideos(record);
}

/** One activity for each time someone watches a video, sent when they finish, close it or leave. */
function watchVideos(record: (kind: string, details: Details) => void) {
  const known = new Set<HTMLVideoElement>();
  const leaving = new Set<() => void>();

  document.addEventListener("play", ({ target }) => {
    // Silent loops play by themselves.
    if (!(target instanceof HTMLVideoElement) || target.loop || known.has(target)) return;
    known.add(target);
    const name = target.getAttribute("aria-label") ?? target.closest("[role=dialog]")?.getAttribute("aria-label") ?? "Video";
    let seconds = 0;
    let last = target.currentTime;
    const send = (finished: boolean) => {
      if (seconds >= 2 || finished) record("video_watched", { name, seconds: Math.round(seconds), finished });
      seconds = 0;
    };
    const leave = () => send(false);
    leaving.add(leave);

    target.addEventListener("timeupdate", () => {
      // Jumping ahead isn't watching.
      const step = target.currentTime - last;
      if (step > 0 && step < 1.5 * Math.max(1, target.playbackRate)) seconds += step;
      last = target.currentTime;
    });
    target.addEventListener("ended", () => send(true));
    target.addEventListener("pause", () => setTimeout(() => {
      if (!target.paused || target.getClientRects().length) return;
      send(false);
      // The project viewer makes a new video each time.
      if (!target.isConnected) {
        known.delete(target);
        leaving.delete(leave);
      }
    }, 1000));
  }, true);

  // Capturing, so this comes before the SDK sends what it has.
  addEventListener("pagehide", () => leaving.forEach((leave) => leave()), true);
}
