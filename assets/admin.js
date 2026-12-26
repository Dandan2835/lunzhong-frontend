(() => {
  const list = document.querySelector("[data-admin-pending]");
  const count = document.querySelector("[data-admin-count]");
  const empty = document.querySelector("[data-admin-empty]");
  const error = document.querySelector("[data-admin-error]");
  if (!list || !count || !empty || !error) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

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

  const handle = async (id, action, article, approve, reject) => {
    clearError();
    approve.disabled = true;
    reject.disabled = true;
    try {
      const response = await fetch("/api/admin/" + action + "/" + encodeURIComponent(id), {
        method: "POST",
        headers: { "X-Admin-Request": "1" }
      });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("request failed");
      }

      article.remove();
      const remaining = list.querySelectorAll(".admin-photo").length;
      count.textContent = String(remaining);
      empty.hidden = remaining !== 0;
    } catch {
      showError("操作失败，请稍后再试。");
      approve.disabled = false;
      reject.disabled = false;
    }
  };

  const makePhoto = (item) => {
    const article = document.createElement("article");
    article.className = "admin-photo";

    const image = document.createElement("img");
    image.src = "/api/media/" + encodeURIComponent(item.id) + "?thumb=1&v=20261226-9";
    image.alt = "待审核照片";
    image.loading = "lazy";
    image.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-photo-body";

    const meta = document.createElement("p");
    meta.className = "admin-photo-meta";
    meta.textContent = "上传于 " + formatDate(item.uploadedAt);

    const name = document.createElement("p");
    name.className = "admin-photo-name";
    name.textContent = item.name || "未命名文件";

    const actions = document.createElement("div");
    actions.className = "admin-photo-actions";

    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "button button-primary";
    approve.textContent = "通过";

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "button button-ghost";
    reject.textContent = "拒绝";

    approve.addEventListener("click", () => handle(item.id, "approve", article, approve, reject));
    reject.addEventListener("click", () => handle(item.id, "reject", article, approve, reject));

    actions.append(approve, reject);
    body.append(meta, name, actions);
    article.append(image, body);
    return article;
  };

  const load = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/pending", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("request failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map(makePhoto));
      count.textContent = String(items.length);
      empty.hidden = items.length !== 0;
    } catch {
      showError("加载失败，请刷新页面重试。");
    }
  };

  load();
})();

(() => {
  const list = document.querySelector("[data-admin-photos]");
  const empty = document.querySelector("[data-admin-photos-empty]");
  const error = document.querySelector("[data-admin-photos-error]");
  if (!list || !empty || !error) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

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

  const makePhoto = (item, reload) => {
    const article = document.createElement("article");
    article.className = "admin-photo";

    const image = document.createElement("img");
    image.src = "/api/media/" + encodeURIComponent(item.id) + "?thumb=1&v=20261226-7";
    image.alt = "相册照片";
    image.loading = "lazy";
    image.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-photo-body";

    const meta = document.createElement("p");
    meta.className = "admin-photo-meta";
    meta.textContent = "上传于 " + formatDate(item.uploadedAt);

    const name = document.createElement("p");
    name.className = "admin-photo-name";
    name.textContent = item.name || "未命名文件";

    const actions = document.createElement("div");
    actions.className = "admin-photo-actions";

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-ghost admin-delete";
    remove.textContent = "删除照片";
    remove.addEventListener("click", async () => {
      if (!window.confirm("确定删除这张相册照片吗？")) {
        return;
      }

      clearError();
      remove.disabled = true;
      try {
        const response = await fetch("/api/admin/photos/" + encodeURIComponent(item.id), {
          method: "DELETE",
          headers: { "X-Admin-Request": "1" }
        });
        if (response.status === 401) {
          window.location.href = "/admin/login";
          return;
        }

        if (!response.ok) {
          throw new Error("delete failed");
        }

        await reload();
      } catch {
        showError("删除失败，请稍后再试。");
        remove.disabled = false;
      }
    });

    actions.append(remove);
    body.append(meta, name, actions);
    article.append(image, body);
    return article;
  };

  const loadPhotos = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/photos", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map((item) => makePhoto(item, loadPhotos)));
      empty.hidden = items.length !== 0;
    } catch {
      showError("相册照片加载失败，请刷新页面重试。");
    }
  };

  loadPhotos();
})();

(() => {
  const form = document.querySelector("[data-activity-form]");
  const list = document.querySelector("[data-admin-activities]");
  const empty = document.querySelector("[data-admin-activities-empty]");
  const error = document.querySelector("[data-activity-error]");
  const status = document.querySelector("[data-activity-status]");
  if (!form || !list || !empty || !error || !status) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

  const setStatus = (message, state = "") => {
    status.textContent = message;
    if (state) {
      status.dataset.state = state;
    } else {
      delete status.dataset.state;
    }
  };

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

  const makeSubmission = (submission, reload) => {
    const article = document.createElement("article");
    article.className = "admin-submission";

    const image = document.createElement("img");
    image.src = submission.imageThumbUrl;
    image.alt = "内容提交图片";
    image.loading = "lazy";
    image.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-submission-body";

    const text = document.createElement("p");
    text.className = "admin-submission-text";
    text.textContent = submission.text;

    const meta = document.createElement("p");
    meta.className = "admin-submission-meta";
    meta.textContent = formatDate(submission.createdAt);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-ghost admin-delete";
    remove.textContent = "删除";
    remove.addEventListener("click", async () => {
      if (!window.confirm("确定删除这条内容提交吗？")) {
        return;
      }

      clearError();
      remove.disabled = true;
      try {
        const response = await fetch("/api/admin/activity-submissions/" + encodeURIComponent(submission.id), {
          method: "DELETE",
          headers: { "X-Admin-Request": "1" }
        });
        if (response.status === 401) {
          window.location.href = "/admin/login";
          return;
        }

        if (!response.ok) {
          throw new Error("delete failed");
        }

        await reload();
      } catch {
        showError("删除失败，请稍后再试。");
        remove.disabled = false;
      }
    });

    body.append(text, meta, remove);
    article.append(image, body);
    return article;
  };

  const makeActivity = (activity, reload) => {
    const article = document.createElement("article");
    article.className = "admin-activity";

    const head = document.createElement("div");
    head.className = "admin-activity-head";

    const cover = document.createElement("img");
    cover.className = "admin-activity-cover";
    cover.src = activity.coverThumbUrl;
    cover.alt = "活动配图";
    cover.loading = "lazy";
    cover.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-activity-body";

    const name = document.createElement("h3");
    name.textContent = activity.name;

    const duration = document.createElement("p");
    duration.className = "admin-activity-duration";
    duration.textContent = "持续时间：" + activity.duration;

    const description = document.createElement("p");
    description.className = "admin-activity-description";
    description.textContent = activity.description;

    const removeActivity = document.createElement("button");
    removeActivity.type = "button";
    removeActivity.className = "button button-ghost admin-delete";
    removeActivity.textContent = "删除活动";
    removeActivity.addEventListener("click", async () => {
      if (!window.confirm("删除这个活动会同时删除它的配图和所有内容提交，确定继续吗？")) {
        return;
      }

      clearError();
      removeActivity.disabled = true;
      try {
        const response = await fetch("/api/admin/activities/" + encodeURIComponent(activity.id), {
          method: "DELETE",
          headers: { "X-Admin-Request": "1" }
        });
        if (response.status === 401) {
          window.location.href = "/admin/login";
          return;
        }

        if (!response.ok) {
          throw new Error("delete failed");
        }

        await reload();
      } catch {
        showError("删除失败，请稍后再试。");
        removeActivity.disabled = false;
      }
    });

    body.append(name, duration, description, removeActivity);
    head.append(cover, body);

    const submissions = document.createElement("div");
    submissions.className = "admin-activity-submissions";
    if (Array.isArray(activity.submissions) && activity.submissions.length > 0) {
      for (const submission of activity.submissions) {
        submissions.append(makeSubmission(submission, reload));
      }
    } else {
      const none = document.createElement("p");
      none.className = "admin-activity-empty";
      none.textContent = "还没有内容提交。";
      submissions.append(none);
    }

    article.append(head, submissions);
    return article;
  };

  const loadActivities = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/activities", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map((activity) => makeActivity(activity, loadActivities)));
      empty.hidden = items.length !== 0;
    } catch {
      showError("活动加载失败，请刷新页面重试。");
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearError();
    const name = form.querySelector('[name="name"]').value.trim();
    const duration = form.querySelector('[name="duration"]').value.trim();
    const description = form.querySelector('[name="description"]').value.trim();
    const cover = form.querySelector('[name="cover"]').files[0];
    if (!name || !duration || !description || !cover) {
      setStatus("请填写活动名称、持续时间、活动说明并选择配图。", "error");
      return;
    }

    const button = form.querySelector("button[type='submit']");
    button.disabled = true;
    setStatus("正在上传活动……");
    try {
      const response = await fetch("/api/admin/activities", {
        method: "POST",
        headers: { "X-Admin-Request": "1" },
        body: new FormData(form)
      });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "上传失败，请稍后再试。");
      }

      form.reset();
      setStatus("活动已上传。", "success");
      await loadActivities();
    } catch (exception) {
      setStatus(exception.message || "上传失败，请稍后再试。", "error");
    } finally {
      button.disabled = false;
    }
  });

  loadActivities();
})();

(() => {
  const list = document.querySelector("[data-admin-gallery]");
  const empty = document.querySelector("[data-gallery-empty]");
  const error = document.querySelector("[data-gallery-error]");
  if (!list || !empty || !error) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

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

  const makeGalleryItem = (item, reload) => {
    const article = document.createElement("article");
    article.className = "admin-submission";

    const image = document.createElement("img");
    image.src = item.thumbUrl;
    image.alt = "画廊作品";
    image.loading = "lazy";
    image.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-submission-body";

    const author = document.createElement("p");
    author.className = "admin-submission-text";
    author.textContent = "作者：" + item.author;

    const meta = document.createElement("p");
    meta.className = "admin-submission-meta";
    meta.textContent = "上传于 " + formatDate(item.uploadedAt);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-ghost admin-delete";
    remove.textContent = "删除作品";
    remove.addEventListener("click", async () => {
      if (!window.confirm("确定删除这幅画廊作品吗？")) {
        return;
      }

      clearError();
      remove.disabled = true;
      try {
        const response = await fetch("/api/admin/gallery/" + encodeURIComponent(item.id), {
          method: "DELETE",
          headers: { "X-Admin-Request": "1" }
        });
        if (response.status === 401) {
          window.location.href = "/admin/login";
          return;
        }

        if (!response.ok) {
          throw new Error("delete failed");
        }

        await reload();
      } catch {
        showError("删除失败，请稍后再试。");
        remove.disabled = false;
      }
    });

    body.append(author, meta, remove);
    article.append(image, body);
    return article;
  };

  const loadGallery = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/gallery", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map((item) => makeGalleryItem(item, loadGallery)));
      empty.hidden = items.length !== 0;
    } catch {
      showError("画廊加载失败，请刷新页面重试。");
    }
  };

  document.addEventListener("admin-gallery-updated", loadGallery);
  loadGallery();
})();

(() => {
  const list = document.querySelector("[data-admin-gallery-pending]");
  const count = document.querySelector("[data-gallery-pending-count]");
  const empty = document.querySelector("[data-gallery-pending-empty]");
  const error = document.querySelector("[data-gallery-pending-error]");
  if (!list || !count || !empty || !error) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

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

  const handle = async (item, action, article, approve, reject) => {
    clearError();
    approve.disabled = true;
    reject.disabled = true;
    try {
      const response = await fetch("/api/admin/gallery/" + encodeURIComponent(item.id) + "/" + action, {
        method: "POST",
        headers: { "X-Admin-Request": "1" }
      });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("request failed");
      }

      article.remove();
      const remaining = list.querySelectorAll(".admin-submission").length;
      count.textContent = String(remaining);
      empty.hidden = remaining !== 0;
      document.dispatchEvent(new Event("admin-gallery-updated"));
    } catch {
      showError("操作失败，请稍后再试。");
      approve.disabled = false;
      reject.disabled = false;
    }
  };

  const makePending = (item) => {
    const article = document.createElement("article");
    article.className = "admin-submission";

    const image = document.createElement("img");
    image.src = item.thumbUrl;
    image.alt = "待审核画廊作品";
    image.loading = "lazy";
    image.decoding = "async";

    const body = document.createElement("div");
    body.className = "admin-submission-body";

    const author = document.createElement("p");
    author.className = "admin-submission-text";
    author.textContent = "作者：" + item.author;

    const meta = document.createElement("p");
    meta.className = "admin-submission-meta";
    meta.textContent = "提交于 " + formatDate(item.uploadedAt);

    const actions = document.createElement("div");
    actions.className = "admin-submission-actions";

    const approve = document.createElement("button");
    approve.type = "button";
    approve.className = "button button-primary";
    approve.textContent = "通过";

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "button button-ghost";
    reject.textContent = "拒绝";

    approve.addEventListener("click", () => handle(item, "approve", article, approve, reject));
    reject.addEventListener("click", async () => {
      if (!window.confirm("确定拒绝并删除这幅画廊作品吗？")) {
        return;
      }

      await handle(item, "reject", article, approve, reject);
    });

    actions.append(approve, reject);
    body.append(author, meta, actions);
    article.append(image, body);
    return article;
  };

  const loadPending = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/gallery/pending", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map(makePending));
      count.textContent = String(items.length);
      empty.hidden = items.length !== 0;
    } catch {
      showError("画廊审核加载失败，请刷新页面重试。");
    }
  };

  loadPending();
})();

(() => {
  const list = document.querySelector("[data-admin-comments]");
  const empty = document.querySelector("[data-admin-comments-empty]");
  const error = document.querySelector("[data-admin-comments-error]");
  if (!list || !empty || !error) {
    return;
  }

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  const clearError = () => {
    error.hidden = true;
    error.textContent = "";
  };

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

  const makeComment = (item, reload) => {
    const article = document.createElement("article");
    article.className = "admin-comment";

    const meta = document.createElement("p");
    meta.className = "admin-comment-meta";
    meta.textContent = item.targetLabel + " · " + formatDate(item.createdAt);

    const author = document.createElement("p");
    author.className = "admin-comment-author";
    author.textContent = item.author;

    const text = document.createElement("p");
    text.className = "admin-comment-text";
    text.textContent = item.text;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-ghost admin-delete";
    remove.textContent = "删除评论";
    remove.addEventListener("click", async () => {
      if (!window.confirm("确定删除这条评论吗？")) {
        return;
      }

      clearError();
      remove.disabled = true;
      try {
        const response = await fetch("/api/admin/comments/" + encodeURIComponent(item.id), {
          method: "DELETE",
          headers: { "X-Admin-Request": "1" }
        });
        if (response.status === 401) {
          window.location.href = "/admin/login";
          return;
        }

        if (!response.ok) {
          throw new Error("delete failed");
        }

        await reload();
      } catch {
        showError("删除失败，请稍后再试。");
        remove.disabled = false;
      }
    });

    article.append(meta, author, text, remove);
    return article;
  };

  const loadComments = async () => {
    clearError();
    try {
      const response = await fetch("/api/admin/comments", { headers: { "Accept": "application/json" } });
      if (response.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      list.replaceChildren(...items.map((item) => makeComment(item, loadComments)));
      empty.hidden = items.length !== 0;
    } catch {
      showError("评论加载失败，请刷新页面重试。");
    }
  };

  loadComments();
})();
