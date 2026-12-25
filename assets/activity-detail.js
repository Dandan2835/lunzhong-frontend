(() => {
  const state = document.querySelector("[data-activity-state]");
  const detail = document.querySelector("[data-activity-detail]");
  if (!state || !detail) {
    return;
  }

  const cover = detail.querySelector("[data-activity-cover]");
  const title = detail.querySelector("[data-activity-title]");
  const duration = detail.querySelector("[data-activity-duration]");
  const description = detail.querySelector("[data-activity-description]");
  const introList = detail.querySelector("[data-intro-list]");
  const introEmpty = detail.querySelector("[data-intro-empty]");
  const form = detail.querySelector("[data-intro-form]");
  const status = detail.querySelector("[data-intro-status]");

  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    state.textContent = "活动不存在或已删除。";
    detail.hidden = true;
    return;
  }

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

  const setStatus = (message, statusState = "") => {
    status.textContent = message;
    if (statusState) {
      status.dataset.state = statusState;
    } else {
      delete status.dataset.state;
    }
  };

  const renderSubmissions = (submissions) => {
    const items = Array.isArray(submissions) ? submissions : [];
    introList.replaceChildren();
    introEmpty.hidden = items.length !== 0;
    for (const submission of items) {
      const card = document.createElement("article");
      card.className = "intro-card";

      const imageLink = document.createElement("a");
      imageLink.className = "intro-card-media";
      imageLink.href = submission.imageFullUrl;
      imageLink.target = "_blank";
      imageLink.rel = "noopener";
      imageLink.setAttribute("aria-label", "查看大图");

      const image = document.createElement("img");
      image.src = submission.imageThumbUrl;
      image.alt = "内容提交图片";
      image.loading = "lazy";
      image.decoding = "async";
      imageLink.append(image);

      const body = document.createElement("div");
      body.className = "intro-card-body";

      const text = document.createElement("p");
      text.className = "intro-card-text";
      text.textContent = submission.text;

      const date = document.createElement("p");
      date.className = "intro-card-date";
      date.textContent = formatDate(submission.createdAt);

      body.append(text, date);
      card.append(imageLink, body);
      introList.append(card);
    }
  };

  const load = async () => {
    try {
      const response = await fetch("/api/activities/" + encodeURIComponent(id), { headers: { "Accept": "application/json" } });
      if (response.status === 404) {
        state.textContent = "活动不存在或已删除。";
        detail.hidden = true;
        return;
      }

      if (!response.ok) {
        throw new Error("load failed");
      }

      const activity = await response.json();
      document.title = activity.name + "｜仑中音游总部";
      cover.src = activity.coverFullUrl;
      cover.alt = activity.name + " 配图";
      title.textContent = activity.name;
      duration.textContent = "持续时间：" + activity.duration;
      description.textContent = activity.description;
      renderSubmissions(activity.submissions);
      state.hidden = true;
      detail.hidden = false;
      setStatus("");
    } catch {
      state.textContent = "活动加载失败，请稍后再试。";
      detail.hidden = true;
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const image = form.querySelector('[name="image"]').files[0];
    const text = form.querySelector('[name="text"]').value.trim();
    if (!image) {
      setStatus("请选择一张图片。", "error");
      return;
    }

    if (!text) {
      setStatus("请填写内容。", "error");
      return;
    }

    if (image.size > 10 * 1024 * 1024) {
      setStatus("图片不能超过 10MB。", "error");
      return;
    }

    const button = form.querySelector("button[type='submit']");
    button.disabled = true;
    setStatus("正在提交……");
    try {
      const response = await fetch("/api/activities/" + encodeURIComponent(id) + "/submissions", {
        method: "POST",
        body: new FormData(form)
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.error || "提交失败，请稍后再试。");
      }

      form.reset();
      await load();
      setStatus("已提交。", "success");
    } catch (exception) {
      setStatus(exception.message || "提交失败，请稍后再试。", "error");
    } finally {
      button.disabled = false;
    }
  });

  load();
})();
