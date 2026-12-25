(() => {
  const header = document.querySelector("[data-header]");
  const nav = document.querySelector("[data-site-nav]");
  const toggle = document.querySelector("[data-menu-toggle]");

  if (!header || !nav || !toggle) {
    return;
  }

  const closeMenu = () => {
    if (!nav.classList.contains("is-open")) {
      return;
    }
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "打开菜单");
  };

  const openMenu = () => {
    nav.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "关闭菜单");
  };

  const syncHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  };

  toggle.addEventListener("click", () => {
    if (nav.classList.contains("is-open")) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  const desktop = window.matchMedia("(min-width: 901px)");
  const handleViewportChange = (event) => {
    if (event.matches) {
      closeMenu();
    }
  };

  if (desktop.addEventListener) {
    desktop.addEventListener("change", handleViewportChange);
  } else {
    desktop.addListener(handleViewportChange);
  }

  syncHeader();
  window.addEventListener("scroll", syncHeader, { passive: true });
})();

(() => {
  const buttons = document.querySelectorAll("[data-copy]");
  if (!buttons.length) {
    return;
  }

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  };

  buttons.forEach((button) => {
    const original = button.textContent;
    let timer;

    button.addEventListener("click", async () => {
      const value = button.getAttribute("data-copy") || "";
      try {
        const copied = await copyText(value);
        if (!copied) {
          throw new Error("copy failed");
        }
        button.textContent = "已复制";
        button.classList.add("is-copied");
      } catch {
        button.textContent = "复制失败";
        button.classList.remove("is-copied");
      }

      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.textContent = original;
        button.classList.remove("is-copied");
      }, 1800);
    });
  });
})();
