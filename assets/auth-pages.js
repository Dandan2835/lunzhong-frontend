(() => {
  const page = document.body.dataset.authPage;
  if (!page) {
    return;
  }

  const rawNext = new URLSearchParams(location.search).get("next") || "";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/login/") && !rawNext.startsWith("/register/")
    ? rawNext
    : "/user/";

  const session = document.querySelector("[data-auth-session]");
  const sessionName = document.querySelector("[data-auth-session-name]");
  const sessionStatus = document.querySelector("[data-auth-session-status]");
  const logoutButton = document.querySelector("[data-auth-logout-button]");

  const showSession = (username) => {
    if (session) {
      session.hidden = false;
    }
    if (sessionName) {
      sessionName.textContent = username;
    }
    const form = document.querySelector("[data-login-form], [data-register-form]");
    const alt = document.querySelector("[data-login-alt], [data-register-alt]");
    if (form) {
      form.hidden = true;
    }
    if (alt) {
      alt.hidden = true;
    }
  };

  const setStatus = (element, message, kind = "") => {
    if (!element) {
      return;
    }
    element.textContent = message;
    if (kind) {
      element.dataset.state = kind;
    } else {
      delete element.dataset.state;
    }
  };

  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      setStatus(sessionStatus, "正在退出……");
      try {
        const response = await fetch("/api/auth/logout", { method: "POST" });
        if (!response.ok) {
          throw new Error("logout failed");
        }
        window.location.href = "/";
      } catch {
        setStatus(sessionStatus, "退出失败，请稍后再试。", "error");
        logoutButton.disabled = false;
      }
    });
  }

  const loginForm = document.querySelector("[data-login-form]");
  if (loginForm) {
    const status = document.querySelector("[data-login-status]");
    const button = loginForm.querySelector("button[type='submit']");
    const registerLink = document.querySelector("[data-register-link]");
    if (registerLink && next !== "/") {
      registerLink.href = "/register/?next=" + encodeURIComponent(next);
    }

    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const username = loginForm.querySelector('[name="username"]').value.trim();
      const password = loginForm.querySelector('[name="password"]').value;
      if (!username || !password) {
        setStatus(status, "请填写用户名和密码。", "error");
        return;
      }

      button.disabled = true;
      setStatus(status, "正在登录……");
      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await response.json().catch(() => null);
        if (response.status === 429) {
          setStatus(status, "操作太频繁，请稍后再试。", "error");
          return;
        }
        if (!response.ok) {
          throw new Error(data?.error || "登录失败，请稍后再试。");
        }
        window.location.href = "/user/";
      } catch (exception) {
        setStatus(status, exception.message || "登录失败，请稍后再试。", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  const registerForm = document.querySelector("[data-register-form]");
  if (registerForm) {
    const status = document.querySelector("[data-register-status]");
    const button = registerForm.querySelector("button[type='submit']");
    const loginLink = document.querySelector("[data-login-link]");
    if (loginLink && next !== "/") {
      loginLink.href = "/login/?next=" + encodeURIComponent(next);
    }

    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const username = registerForm.querySelector('[name="username"]').value.trim();
      const password = registerForm.querySelector('[name="password"]').value;
      const confirm = registerForm.querySelector('[name="passwordConfirm"]').value;
      if (!username || !password || !confirm) {
        setStatus(status, "请填写用户名、密码和确认密码。", "error");
        return;
      }

      if (username.length < 2 || username.length > 20 || /\s/.test(username)) {
        setStatus(status, "用户名需要 2 到 20 个字，不能包含空格。", "error");
        return;
      }

      if (password.length < 8) {
        setStatus(status, "密码至少需要 8 位。", "error");
        return;
      }

      if (password !== confirm) {
        setStatus(status, "两次输入的密码不一致。", "error");
        return;
      }

      button.disabled = true;
      setStatus(status, "正在注册……");
      try {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        const data = await response.json().catch(() => null);
        if (response.status === 429) {
          setStatus(status, "操作太频繁，请稍后再试。", "error");
          return;
        }
        if (!response.ok) {
          throw new Error(data?.error || "注册失败，请稍后再试。");
        }
        window.location.href = "/user/";
      } catch (exception) {
        setStatus(status, exception.message || "注册失败，请稍后再试。", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  const authReady = window.LunzhongAuthReady || fetch("/api/auth/me", { headers: { "Accept": "application/json" } })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => (data && data.authenticated ? data.username : ""))
    .catch(() => "");

  authReady.then((username) => {
    if (username) {
      showSession(username);
    }
  });
})();
