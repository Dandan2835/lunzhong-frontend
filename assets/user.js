(() => {
  const card = document.querySelector("[data-user-card]");
  if (!card) {
    return;
  }

  const guard = document.querySelector("[data-user-guard]");
  const nameEl = document.querySelector("[data-user-name]");
  const qqEl = document.querySelector("[data-user-qq]");
  const passwordModal = document.querySelector("[data-password-modal]");
  const passwordForm = document.querySelector("[data-password-form]");
  const passwordStatus = document.querySelector("[data-password-status]");
  const deleteModal = document.querySelector("[data-delete-modal]");
  const deleteStatus = document.querySelector("[data-delete-status]");

  const setStatus = (element, message, kind = "") => {
    if (!element) return;
    element.textContent = message;
    if (kind) element.dataset.state = kind;
    else delete element.dataset.state;
  };

  const readJson = (response) => response.json().catch(() => null);

  /* ---- 显示当前账号信息 ---- */

  const showGuard = (message) => {
    card.hidden = true;
    if (guard) {
      guard.hidden = false;
      guard.textContent = message;
    }
  };

  const renderQQ = (value) => {
    const qq = (value || "").trim();
    qqEl.textContent = qq || "—";
    qqEl.classList.toggle("is-empty", !qq);
    qqEl.dataset.value = qq;
  };

  const loadProfile = async () => {
    try {
      const response = await fetch("/api/auth/me", { headers: { Accept: "application/json" } });
      if (!response.ok) {
        showGuard("无法读取账号信息，请稍后再试。");
        return;
      }
      const data = await readJson(response);
      if (!data || !data.authenticated) {
        showGuard("请先登录后查看账号信息。");
        return;
      }
      nameEl.textContent = data.username || "";
      renderQQ(data.qq || "");
      card.hidden = false;
    } catch {
      showGuard("无法读取账号信息，请稍后再试。");
    }
  };

  /* ---- 绑定 QQ：双击编辑 ---- */

  const startQqEdit = () => {
    if (qqEl.classList.contains("is-editing")) return;
    const current = qqEl.dataset.value || "";
    qqEl.classList.add("is-editing");
    qqEl.setAttribute("contenteditable", "plaintext-only");
    qqEl.setAttribute("spellcheck", "false");
    qqEl.textContent = current;
    qqEl.focus();
    document.getSelection()?.selectAllChildren(qqEl);
  };

  const finishQqEdit = async (save) => {
    if (!qqEl.classList.contains("is-editing")) return;
    const next = save ? qqEl.textContent.trim() : qqEl.dataset.value || "";
    qqEl.classList.remove("is-editing");
    qqEl.removeAttribute("contenteditable");
    if (!save || next === (qqEl.dataset.value || "")) {
      renderQQ(qqEl.dataset.value || "");
      return;
    }
    renderQQ(next);
    try {
      const response = await fetch("/api/auth/qq", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ qq: next })
      });
      if (!response.ok) {
        throw new Error("save failed");
      }
      renderQQ(next);
    } catch {
      renderQQ(qqEl.dataset.value || "");
    }
  };

  qqEl.addEventListener("dblclick", startQqEdit);
  qqEl.addEventListener("blur", () => finishQqEdit(true));
  qqEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finishQqEdit(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finishQqEdit(false);
    }
  });

  /* ---- 登出 ---- */

  const logoutButton = document.querySelector("[data-user-logout]");
  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      try {
        const response = await fetch("/api/auth/logout", { method: "POST", headers: { Accept: "application/json" } });
        if (!response.ok) {
          throw new Error("logout failed");
        }
        window.location.href = "/";
      } catch {
        logoutButton.disabled = false;
      }
    });
  }

  /* ---- 弹窗 ---- */

  const openModal = (modal) => {
    modal.hidden = false;
    modal.querySelector("input, button, .user-solid-danger-button")?.focus();
  };

  const closeModal = (modal) => {
    modal.hidden = true;
  };

  document.querySelector("[data-open-password]")?.addEventListener("click", () => {
    setStatus(passwordStatus, "");
    openModal(passwordModal);
  });
  document.querySelector("[data-close-password]")?.addEventListener("click", () => closeModal(passwordModal));

  document.querySelector("[data-open-delete]")?.addEventListener("click", () => {
    setStatus(deleteStatus, "");
    openModal(deleteModal);
  });
  document.querySelector("[data-close-delete]")?.addEventListener("click", () => closeModal(deleteModal));

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!passwordModal.hidden) closeModal(passwordModal);
    if (!deleteModal.hidden) closeModal(deleteModal);
  });

  /* ---- 修改密码 ---- */

  passwordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const oldValue = passwordForm.querySelector('[name="oldPassword"]').value;
    const newValue = passwordForm.querySelector('[name="newPassword"]').value;
    const confirmValue = passwordForm.querySelector('[name="confirmPassword"]').value;

    if (!oldValue || !newValue || !confirmValue) {
      setStatus(passwordStatus, "请填写原密码、新密码和确认密码。", "error");
      return;
    }
    if (newValue.length < 8) {
      setStatus(passwordStatus, "新密码至少需要 8 位。", "error");
      return;
    }
    if (newValue !== confirmValue) {
      setStatus(passwordStatus, "两次输入的新密码不一致。", "error");
      return;
    }

    const submit = passwordForm.querySelector("[type='submit']");
    submit.disabled = true;
    setStatus(passwordStatus, "正在提交……");
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ oldPassword: oldValue, newPassword: newValue })
      });
      const data = await readJson(response);
      if (!response.ok) {
        throw new Error(data?.error || "修改失败，请稍后再试。");
      }
      passwordForm.reset();
      setStatus(passwordStatus, "密码已修改。", "success");
    } catch (exception) {
      setStatus(passwordStatus, exception.message || "修改失败，请稍后再试。", "error");
    } finally {
      submit.disabled = false;
    }
  });

  /* ---- 注销账号 ---- */

  document.querySelector("[data-confirm-delete]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    setStatus(deleteStatus, "正在注销……");
    try {
      const response = await fetch("/api/auth/account", { method: "DELETE", headers: { Accept: "application/json" } });
      if (!response.ok) {
        const data = await readJson(response);
        throw new Error(data?.error || "注销失败，请稍后再试。");
      }
      window.location.href = "/";
    } catch (exception) {
      setStatus(deleteStatus, exception.message || "注销失败，请稍后再试。", "error");
      button.disabled = false;
    }
  });

  loadProfile();
})();
