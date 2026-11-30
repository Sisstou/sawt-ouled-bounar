const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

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
    if (window.matchMedia("(max-width: 650px)").matches) {
      menuToggle?.focus({ preventScroll: true });
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mainNav?.classList.contains("open")) {
    setMenuOpen(false);
    menuToggle?.focus();
  }
});

document.getElementById("year")?.replaceChildren(
  document.createTextNode(String(new Date().getFullYear()))
);
