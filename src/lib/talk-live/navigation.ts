import { SLIDES, stepCount } from "./slides";
import type { LiveChannel } from "./channel";
import type { LiveState } from "./types";

/** The position after the current one, or null at the end. */
export function nextPosition(state: LiveState): { slide: number; step: number } | null {
  if (state.step + 1 < stepCount(state.slide)) return { slide: state.slide, step: state.step + 1 };
  if (state.slide < SLIDES.length) return { slide: state.slide + 1, step: 0 };
  return null;
}

export function previousPosition(state: LiveState): { slide: number; step: number } | null {
  if (state.step > 0) return { slide: state.slide, step: state.step - 1 };
  if (state.slide > 1) return { slide: state.slide - 1, step: stepCount(state.slide - 1) - 1 };
  return null;
}

export function goNext(channel: LiveChannel): void {
  const to = nextPosition(channel.state());
  if (to) channel.send({ type: "go", ...to });
}

export function goPrevious(channel: LiveChannel): void {
  const to = previousPosition(channel.state());
  if (to) channel.send({ type: "go", ...to });
}

/** Arrow keys, space and the page keys a presentation clicker sends. */
export function bindNavigationKeys(channel: LiveChannel): void {
  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case " ":
        event.preventDefault();
        goNext(channel);
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
        event.preventDefault();
        goPrevious(channel);
        break;
      case "Home":
        event.preventDefault();
        channel.send({ type: "go", slide: 1, step: 0 });
        break;
      case "r":
        channel.send({ type: "reactions", on: !channel.state().reactionsOn });
        break;
    }
  });
}

/** Scale a 1920x1080 stage into its container. */
export function fitStage(container: HTMLElement, stage: HTMLElement): void {
  const fit = (): void => {
    const scale = Math.min(container.clientWidth / 1920, container.clientHeight / 1080);
    const x = (container.clientWidth - 1920 * scale) / 2;
    const y = (container.clientHeight - 1080 * scale) / 2;
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };
  new ResizeObserver(fit).observe(container);
  fit();
}
