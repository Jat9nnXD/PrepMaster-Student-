/* ==========================================================================
   PrepMaster Student — Light & Dark Mode Toggle
   Applies saved theme immediately (avoids flash) and wires toggle buttons.
   ========================================================================== */

(function () {
  const THEME_KEY = "pm_theme";

  function getPreferredTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      const label = theme === "dark" ? "Light mode" : "Dark mode";
      const icon = theme === "dark" ? "☀" : "☾";
      btn.setAttribute("aria-label", `Switch to ${label.toLowerCase()}`);
      btn.setAttribute("title", `Switch to ${label.toLowerCase()}`);
      const iconEl = btn.querySelector(".theme-icon");
      const textEl = btn.querySelector(".theme-text");
      if (iconEl) iconEl.textContent = icon;
      if (textEl) textEl.textContent = label;
    });
  }

  // Apply right away before paint
  const initialTheme = getPreferredTheme();
  document.documentElement.setAttribute("data-theme", initialTheme);

  document.addEventListener("DOMContentLoaded", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") || "light");
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        const next = current === "dark" ? "light" : "dark";
        localStorage.setItem(THEME_KEY, next);
        applyTheme(next);
      });
    });
  });
})();
