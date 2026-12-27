(() => {
  const fetchJson = async (url) => {
    const response = await fetch(url, { headers: { "Accept": "application/json" } });
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    return response.json();
  };

  const makeArrow = () => {
    const namespace = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(namespace, "svg");
    svg.setAttribute("class", "icon home-activity-arrow");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    const path = document.createElementNS(namespace, "path");
    path.setAttribute("d", "M5 12h14M13 6l6 6-6 6");
    svg.append(path);
    return svg;
  };

  const setupActivities = async () => {
    const list = document.querySelector("[data-home-activities]");
    const state = document.querySelector("[data-home-activities-state]");
    if (!list || !state) {
      return;
    }

    try {
      const data = await fetchJson("/api/activities");
      const items = Array.isArray(data.items) ? data.items : [];

      if (items.length === 0) {
        list.hidden = true;
        state.hidden = false;
        state.textContent = "近期还没有活动。";
        return;
      }

      const recent = items.slice(0, 5);
      list.replaceChildren(...recent.map((activity) => {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.className = "home-activity-link";
        link.href = "/activities/detail.html?id=" + encodeURIComponent(activity.id);

        const text = document.createElement("span");
        text.className = "home-activity-text";

        const name = document.createElement("span");
        name.className = "home-activity-name";
        name.textContent = activity.name || "未命名活动";
        text.append(name);

        if (activity.duration) {
          const duration = document.createElement("span");
          duration.className = "home-activity-duration";
          duration.textContent = activity.duration;
          text.append(duration);
        }

        link.append(text, makeArrow());
        item.append(link);
        return item;
      }));

      list.hidden = false;
      state.hidden = true;
    } catch {
      list.hidden = true;
      state.hidden = false;
      state.textContent = "近期活动加载失败，请稍后再试。";
    }
  };

  setupActivities();
})();
