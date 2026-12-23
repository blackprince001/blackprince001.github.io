/** Fades filtered results in, so a new list doesn't snap into place. */
export function softSwap(elements: Iterable<HTMLElement>) {
  for (const element of elements) {
    if (!element.hidden) element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease-out" });
  }
}
