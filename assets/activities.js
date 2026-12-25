(() => {
  const list = document.querySelector("[data-activities-list]");
  if (!list) {
    return;
  }

  const showState = (message) => {
    const state = document.createElement("p");
    state.className = "activities-state";
    state.textContent = message;
    list.replaceChildren(state);
  };

  const makeCard = (activity) => {
    const article = document.createElement("article");
    article.className = "activity-card";

    const href = "/activities/detail.html?id=" + encodeURIComponent(activity.id);

    const coverLink = document.createElement("a");
    coverLink.className = "activity-cover-link";
    coverLink.href = href;
    coverLink.setAttribute("aria-label", "查看活动 " + activity.name);

    const cover = document.createElement("img");
    cover.src = activity.coverThumbUrl;
    cover.alt = activity.name + " 配图";
    cover.loading = "lazy";
    cover.decoding = "async";
    coverLink.append(cover);

    const body = document.createElement("div");
    body.className = "activity-card-body";

    const title = document.createElement("h2");
    title.className = "activity-card-title";
    const titleLink = document.createElement("a");
    titleLink.href = href;
    titleLink.textContent = activity.name;
    title.append(titleLink);

    const duration = document.createElement("p");
    duration.className = "activity-card-duration";
    duration.textContent = activity.duration;

    const description = document.createElement("p");
    description.className = "activity-card-description";
    description.textContent = activity.description;

    const more = document.createElement("a");
    more.className = "activity-card-more";
    more.href = href;
    more.textContent = "查看活动 →";

    body.append(title, duration, description, more);
    article.append(coverLink, body);
    return article;
  };

  const load = async () => {
    try {
      const response = await fetch("/api/activities", { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        showState("还没有活动。");
        return;
      }

      list.replaceChildren(...items.map(makeCard));
    } catch {
      showState("活动加载失败，请稍后再试。");
    }
  };

  load();
})();
