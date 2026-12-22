"use client";

/**
 * Switches between light and dark. Until the visitor chooses, the site follows the system
 * setting. The choice is kept in the browser's local storage under "tema".
 */
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const current =
      root.dataset["theme"] ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset["theme"] = next;
    try {
      window.localStorage.setItem("tema", next);
    } catch {
      // Storage is blocked: the choice lasts until the page is left.
    }
  };
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label="Byt mellan ljust och mörkt läge"
      title="Byt mellan ljust och mörkt läge"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
      </svg>
    </button>
  );
}

/** Runs before the page is drawn, so a chosen theme never flashes the other one first. */
export const THEME_SCRIPT =
  'try{var t=localStorage.getItem("tema");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}';
