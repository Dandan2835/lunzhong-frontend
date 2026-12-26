(() => {
  const overlay = document.createElement("div");
  overlay.className = "album-lightbox";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "图片与评论");

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "album-lightbox-close";
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "关闭");

  const layout = document.createElement("div");
  layout.className = "album-lightbox-layout";

  const image = document.createElement("img");
  image.className = "album-lightbox-image";
  image.alt = "图片大图";

  const panel = document.createElement("aside");
  panel.className = "album-lightbox-comments";

  const heading = document.createElement("h2");
  heading.textContent = "评论";

  const state = document.createElement("p");
  state.className = "comment-state";
  state.setAttribute("role", "status");

  const list = document.createElement("div");
  list.className = "comment-list";
  list.setAttribute("aria-live", "polite");

  const form = document.createElement("form");
  form.className = "comment-form";

  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.name = "author";
  nameInput.maxLength = 30;
  nameInput.placeholder = "名字（可留空）";
  nameInput.autocomplete = "nickname";
  nameInput.setAttribute("aria-label", "评论者名字");

  const textInput = document.createElement("textarea");
  textInput.name = "text";
  textInput.rows = 3;
  textInput.maxLength = 500;
  textInput.placeholder = "写点评论……";
  textInput.required = true;
  textInput.setAttribute("aria-label", "评论内容");

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "button button-primary";
  submit.textContent = "发表评论";

  const formStatus = document.createElement("p");
  formStatus.className = "comment-status";
  formStatus.setAttribute("role", "status");
  formStatus.setAttribute("aria-live", "polite");

  form.append(nameInput, textInput, submit, formStatus);
  panel.append(heading, state, list, form);
  layout.append(image, panel);
  overlay.append(closeButton, layout);
  document.body.append(overlay);

  const authReady = window.LunzhongAuthReady || Promise.resolve("");

  let targetType = "";
  let targetId = "";
  let lastFocused = null;

  const formatDate = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }

    return date.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const setFormStatus = (message, kind = "") => {
    formStatus.textContent = message;
    if (kind) {
      formStatus.dataset.state = kind;
    } else {
      delete formStatus.dataset.state;
    }
  };

  const makeComment = (comment) => {
    const article = document.createElement("article");
    article.className = "comment-item";

    const head = document.createElement("div");
    head.className = "comment-head";

    const author = document.createElement("strong");
    author.className = "comment-author";
    author.textContent = comment.author;

    const time = document.createElement("time");
    time.className = "comment-time";
    time.dateTime = comment.createdAt;
    time.textContent = formatDate(comment.createdAt);

    const text = document.createElement("p");
    text.className = "comment-text";
    text.textContent = comment.text;

    head.append(author, time);
    article.append(head, text);
    return article;
  };

  const loadComments = async () => {
    state.hidden = false;
    state.textContent = "正在加载评论……";
    list.replaceChildren();
    try {
      const params = new URLSearchParams({ targetType, targetId });
      const response = await fetch("/api/comments?" + params.toString(), { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        state.textContent = "还没有评论，来写第一条吧。";
        return;
      }

      state.hidden = true;
      list.replaceChildren(...items.map(makeComment));
    } catch {
      state.hidden = false;
      state.textContent = "评论加载失败，请稍后再试。";
    }
  };

  const open = async (url, type, id) => {
    targetType = type;
    targetId = id;
    image.src = url;
    const username = await authReady;
    if (!nameInput.value) {
      nameInput.value = username || "";
    }
    textInput.value = "";
    setFormStatus("");
    overlay.hidden = false;
    document.body.classList.add("lightbox-open");
    lastFocused = document.activeElement;
    closeButton.focus();
    loadComments();
  };

  const close = () => {
    overlay.hidden = true;
    image.removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  };

  closeButton.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) {
      close();
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const author = nameInput.value.trim();
    const text = textInput.value.trim();
    if (!text) {
      setFormStatus("请填写评论内容。", "error");
      return;
    }

    if (author.length > 30) {
      setFormStatus("名字最多 30 个字。", "error");
      return;
    }

    submit.disabled = true;
    setFormStatus("正在发表……");
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, author, text })
      });
      const data = await response.json().catch(() => null);
      if (response.status === 429) {
        setFormStatus("发表太频繁，请稍后再试。", "error");
        return;
      }

      if (!response.ok) {
        throw new Error(data?.error || "发表失败，请稍后再试。");
      }

      textInput.value = "";
      setFormStatus("评论已发表。", "success");
      await loadComments();
    } catch (exception) {
      setFormStatus(exception.message || "发表失败，请稍后再试。", "error");
    } finally {
      submit.disabled = false;
    }
  });

  window.PhotoViewer = { open };
})();
