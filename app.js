const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");
const mobileMenuQuery = window.matchMedia("(max-width: 650px)");

function setMenuOpen(isOpen) {
  if (!menuToggle || !mainNav) return;
  mainNav.classList.toggle("open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "إغلاق القائمة" : "فتح القائمة");
}

menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") !== "true";
  setMenuOpen(isOpen);
});

mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    setMenuOpen(false);
    if (mobileMenuQuery.matches) {
      const href = link.getAttribute("href") || "";
      const target = href.startsWith("#") ? document.getElementById(href.slice(1)) : null;
      if (target) {
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
      }
    }
  });
});

// Keep the mobile menu state in sync when crossing the responsive breakpoint.
mobileMenuQuery.addEventListener?.("change", (event) => {
  if (!event.matches) setMenuOpen(false);
});

// Close an open menu when the user clicks outside the navigation controls.
document.addEventListener("click", (event) => {
  if (
    mainNav?.classList.contains("open") &&
    !mainNav.contains(event.target) &&
    !menuToggle?.contains(event.target)
  ) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mainNav?.classList.contains("open")) {
    setMenuOpen(false);
    menuToggle?.focus();
  }
});

document.getElementById("year")?.replaceChildren(
  document.createTextNode(String(new Date().getFullYear())),
);
