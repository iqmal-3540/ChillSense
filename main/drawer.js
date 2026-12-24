// Turns the sidebar into a drawer on phones and tablets.
const sidebar = document.querySelector(".sidebar");
const brand = document.querySelector(".brand-box");

if (sidebar && brand) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "menu-btn";
  button.textContent = "☰";
  button.setAttribute("aria-label", "Open menu");
  button.setAttribute("aria-expanded", "false");
  brand.prepend(button);

  const backdrop = document.createElement("div");
  backdrop.className = "drawer-backdrop";
  document.body.append(backdrop);

  // Store name (or Login) goes to the top of the menu
  const store = document.getElementById("topAuthLink");
  if (store) {
    store.className = "drawer-store";
    sidebar.prepend(store);
  }
  document.querySelector(".top-links")?.remove();

  const home = sidebar.querySelector('a.side-link[href="dashboard.html"]');
  if (home) home.textContent = "Home";

  const setOpen = (open) => {
    document.body.classList.toggle("drawer-open", open);
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => setOpen(true));
  backdrop.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
}
