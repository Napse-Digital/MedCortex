(() => {
  const fallback = "light";
  try {
    const stored = localStorage.getItem("cc_theme");
    const theme =
      stored === "light" ||
      stored === "dark" ||
      stored === "forest" ||
      stored === "emerald"
        ? stored
        : fallback;
    const isDark = theme === "dark" || theme === "forest";
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.setAttribute("data-cc-theme", theme);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  } catch {
    document.documentElement.classList.remove("dark");
    document.documentElement.setAttribute("data-cc-theme", fallback);
    document.documentElement.style.colorScheme = "light";
  }
})();
