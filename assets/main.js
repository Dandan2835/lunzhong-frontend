(() => {
  const header = document.querySelector("[data-header]");
  const nav = document.querySelector("[data-site-nav]");
  const toggle = document.querySelector("[data-menu-toggle]");

  if (!header || !nav || !toggle) {
    return;
  }

  const desktop = window.matchMedia("(min-width: 901px)");

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

  const syncInert = () => {
    nav.inert = desktop.matches ? false : !isOpen();
  };

  const closeMenu = () => {
    if (!isOpen()) {
      return;
    }
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "打开菜单");
    nav.classList.remove("is-open");
    syncInert();
  };

  const openMenu = () => {
    nav.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "关闭菜单");
    syncInert();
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

  const handleViewportChange = (event) => {
    if (event.matches) {
      closeMenu();
    }
    syncInert();
  };

  if (desktop.addEventListener) {
    desktop.addEventListener("change", handleViewportChange);
  } else {
    desktop.addListener(handleViewportChange);
  }

  syncInert();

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

(() => {
  const login = document.querySelector("[data-auth-login]");
  const logout = document.querySelector("[data-auth-logout]");
  if (!login && !logout) {
    return;
  }

  const isAuthPage = location.pathname.startsWith("/login/") || location.pathname.startsWith("/register/");
  const current = location.pathname + location.search;

  const apply = (username) => {
    window.LunzhongUser = username;
    if (username) {
      if (login) {
        login.textContent = username;
        login.href = "/login/";
        login.title = "已登录：" + username;
        login.hidden = false;
      }
      if (logout) {
        logout.hidden = false;
      }
      return;
    }

    if (login) {
      login.textContent = "登录";
      login.href = isAuthPage ? "/login/" : "/login/?next=" + encodeURIComponent(current);
      login.title = "";
      login.hidden = false;
    }
    if (logout) {
      logout.hidden = true;
    }
  };

  window.LunzhongAuthReady = fetch("/api/auth/me", { headers: { "Accept": "application/json" } })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      const username = data && data.authenticated ? data.username : "";
      apply(username);
      return username;
    })
    .catch(() => {
      apply("");
      return "";
    });
})();
