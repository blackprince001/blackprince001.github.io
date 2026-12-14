// Opens and closes a media <dialog> the way Cambio (raphaelsalaja/cambio, MIT) does:
// the thumbnail itself travels to the centre of the screen and back, the scrim fades
// with it, and an image can be dragged away to dismiss. Timings and drag values are
// Cambio's defaults ("smooth" preset, 100px / 500px/s dismiss). Cambio needs React 19,
// so this does the same with the Web Animations API on plain DOM.

const DURATION = 300;
const EASE = "cubic-bezier(0.42, 0, 0.58, 1)";
const SNAP_BACK_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DISMISS_DISTANCE = 100;
const DISMISS_SPEED = 500;
const MEDIA_READY_TIMEOUT = 400;

interface Options {
  dialog: HTMLDialogElement;
  scrim: HTMLElement;
  /** The element that travels: the full-size image or video inside the dialog. */
  getMedia: () => HTMLElement | null;
  /** The thumbnail on the page it travels from and back to. */
  getSource: () => HTMLElement | null;
}

type Pose = { translate: string; scale: string; clipPath: string; opacity: string };

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const lerp = (value: number, from: number[], to: number[]) => {
  if (value <= from[0]) return to[0];
  for (let i = 1; i < from.length; i++) {
    if (value <= from[i]) {
      const t = (value - from[i - 1]) / (from[i] - from[i - 1]);
      return to[i - 1] + (to[i] - to[i - 1]) * t;
    }
  }
  return to[to.length - 1];
};
const radiusOf = (element: Element) => parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
const isOnScreen = (rect: DOMRect) =>
  rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0
  && rect.top < innerHeight && rect.left < innerWidth;

// Wait until the media has a real size, but never hold the dialog for long.
const whenSized = (media: HTMLElement) => {
  const timeout = new Promise((resolve) => setTimeout(resolve, MEDIA_READY_TIMEOUT));
  if (media instanceof HTMLImageElement && !media.complete) {
    return Promise.race([media.decode().catch(() => {}), timeout]);
  }
  if (media instanceof HTMLVideoElement && media.readyState < 1) {
    return Promise.race([new Promise((resolve) => media.addEventListener("loadedmetadata", resolve, { once: true })), timeout]);
  }
  return Promise.resolve();
};

// The pose that makes `target` (laid out at its final place) cover `source` exactly:
// scale to cover, move centre onto centre, and clip away whatever spills over.
const poseOver = (source: DOMRect, target: DOMRect, sourceRadius: number): Pose => {
  const scale = Math.max(source.width / target.width, source.height / target.height);
  const x = source.left + source.width / 2 - (target.left + target.width / 2);
  const y = source.top + source.height / 2 - (target.top + target.height / 2);
  const insetX = Math.max(0, (target.width - source.width / scale) / 2);
  const insetY = Math.max(0, (target.height - source.height / scale) / 2);
  return {
    translate: `${x}px ${y}px`,
    scale: `${scale}`,
    clipPath: `inset(${insetY}px ${insetX}px round ${sourceRadius / scale}px)`,
    opacity: "1",
  };
};
const restPose = (media: HTMLElement): Pose => ({
  translate: "0px 0px",
  scale: "1",
  clipPath: `inset(0px 0px round ${radiusOf(media)}px)`,
  opacity: "1",
});
// Whatever is on screen right now, mid-animation or mid-drag, so motion never jumps.
const presentedPose = (media: HTMLElement): Pose => {
  const style = getComputedStyle(media);
  return {
    translate: style.translate === "none" ? "0px 0px" : style.translate,
    scale: style.scale === "none" ? "1" : style.scale,
    clipPath: style.clipPath === "none" ? restPose(media).clipPath : style.clipPath,
    opacity: style.opacity,
  };
};
const parseTranslate = (value: string) => {
  const [x = 0, y = 0] = value.split(" ").map((part) => parseFloat(part) || 0);
  return { x, y };
};

export function createMediaViewer({ dialog, scrim, getMedia, getSource }: Options) {
  let running: Animation[] = [];
  let hiddenSource: HTMLElement | null = null;
  let closing = false;
  let drag: { pointerId: number; startX: number; startY: number; base: { x: number; y: number }; samples: { x: number; y: number; t: number }[] } | null = null;

  const animate = (element: HTMLElement, keyframes: Keyframe[], easing = EASE, fill: FillMode = "none") => {
    const animation = element.animate(keyframes, { duration: DURATION, easing, fill });
    running.push(animation);
    return animation;
  };
  const stopAnimations = () => {
    running.forEach((animation) => animation.cancel());
    running = [];
  };
  const clearInline = (media: HTMLElement | null) => {
    media?.style.removeProperty("translate");
    media?.style.removeProperty("scale");
    media?.style.removeProperty("opacity");
  };
  const showSource = () => {
    if (hiddenSource) hiddenSource.style.visibility = "";
    hiddenSource = null;
  };
  const hideSource = (source: HTMLElement | null) => {
    if (source === hiddenSource) return;
    showSource();
    if (!source) return;
    source.style.visibility = "hidden";
    hiddenSource = source;
  };

  const open = async () => {
    stopAnimations();
    closing = false;
    if (!dialog.open) dialog.showModal();
    const media = getMedia();
    const source = getSource();
    if (!media) return;

    media.style.opacity = "0";
    await whenSized(media);
    media.style.removeProperty("opacity");
    if (!dialog.open || closing) return;

    const target = media.getBoundingClientRect();
    const from = source?.getBoundingClientRect();
    if (prefersReducedMotion() || !source || !from || !isOnScreen(from) || !target.width || !target.height) {
      animate(scrim, [{ opacity: 0 }, { opacity: 1 }]);
      animate(media, [{ opacity: 0 }, { opacity: 1 }]);
      return;
    }

    hideSource(source);
    animate(media, [{ ...poseOver(from, target, radiusOf(source)) }, { ...restPose(media) }]);
    animate(scrim, [{ opacity: 0 }, { opacity: 1 }]);
  };

  const finishClose = () => {
    if (dialog.open) dialog.close();
  };

  const close = () => {
    if (closing || !dialog.open) return;
    closing = true;
    drag = null;
    const media = getMedia();
    const source = hiddenSource ?? getSource();
    const scrimOpacity = getComputedStyle(scrim).opacity;
    const current = media ? presentedPose(media) : null;
    stopAnimations();
    clearInline(media);

    const target = media?.getBoundingClientRect();
    const to = source?.getBoundingClientRect();
    const scrimOut = animate(scrim, [{ opacity: scrimOpacity }, { opacity: 0 }], EASE, "forwards");

    if (!media || !current || prefersReducedMotion() || !source || !to || !target || !isOnScreen(to) || !target.width) {
      if (media) animate(media, [{ ...current, opacity: current?.opacity ?? "1" }, { opacity: 0 }], EASE, "forwards");
      scrimOut.finished.then(finishClose, () => {});
      return;
    }

    hideSource(source);
    animate(media, [{ ...current }, { ...poseOver(to, target, radiusOf(source)) }], EASE, "forwards")
      .finished.then(finishClose, () => {});
  };

  // Cleanup runs however the dialog ended up closed, animated or not.
  dialog.addEventListener("close", () => {
    stopAnimations();
    clearInline(getMedia());
    showSource();
    closing = false;
    drag = null;
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).hasAttribute("data-viewer-dismiss")) close();
  });

  // Drag to dismiss, images only: video controls need their own pointer input.
  dialog.addEventListener("pointerdown", (event) => {
    const media = getMedia();
    if (closing || drag || event.button !== 0 || !(media instanceof HTMLImageElement) || event.target !== media) return;
    event.preventDefault();
    const pose = presentedPose(media);
    stopAnimations();
    scrim.style.removeProperty("opacity");
    media.style.translate = pose.translate;
    media.style.scale = pose.scale;
    media.style.opacity = pose.opacity;
    media.setPointerCapture(event.pointerId);
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      base: parseTranslate(pose.translate),
      samples: [{ x: event.clientX, y: event.clientY, t: event.timeStamp }],
    };
  });
  dialog.addEventListener("pointermove", (event) => {
    const media = getMedia();
    if (!drag || !media || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    // Cambio's resistance: the further it goes, the harder it pulls back.
    const resistance = Math.max(0.1, 1 - Math.log(Math.hypot(dx, dy) / 20 + 1) / 4);
    const x = drag.base.x + dx * resistance;
    const y = drag.base.y + dy * resistance;
    const distance = Math.hypot(x, y);
    media.style.translate = `${x}px ${y}px`;
    media.style.scale = `${lerp(distance, [0, 50, 100], [1, 0.98, 0.95])}`;
    media.style.opacity = `${lerp(distance, [0, 80], [1, 0.96])}`;
    drag.samples.push({ x: event.clientX, y: event.clientY, t: event.timeStamp });
    if (drag.samples.length > 6) drag.samples.shift();
  });
  const endDrag = (event: PointerEvent) => {
    const media = getMedia();
    if (!drag || !media || event.pointerId !== drag.pointerId) return;
    const first = drag.samples[0];
    const elapsed = Math.max(1, event.timeStamp - first.t) / 1000;
    const speed = Math.hypot(event.clientX - first.x, event.clientY - first.y) / elapsed;
    const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    drag = null;

    if (event.type === "pointerup" && (distance > DISMISS_DISTANCE || speed > DISMISS_SPEED)) {
      close();
      return;
    }
    const current = presentedPose(media);
    clearInline(media);
    animate(media, [{ ...current }, { ...restPose(media) }], SNAP_BACK_EASE);
  };
  dialog.addEventListener("pointerup", endDrag);
  dialog.addEventListener("pointercancel", endDrag);
  dialog.addEventListener("dragstart", (event) => event.preventDefault());

  return {
    open,
    close,
    /** Call after switching to another item so the right thumbnail stays hidden. */
    syncSource: () => {
      if (dialog.open && !closing) hideSource(getSource());
    },
  };
}
