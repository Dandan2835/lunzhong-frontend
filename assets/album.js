(() => {
  const timeline = document.querySelector("[data-album-timeline]");
  if (!timeline) {
    return;
  }

  const formatDate = (value) => {
    const parts = String(value).split("-");
    if (parts.length !== 3) {
      return String(value);
    }

    return parts[0] + "年" + Number(parts[1]) + "月" + Number(parts[2]) + "日";
  };

  const showState = (message, isError = false) => {
    const state = document.createElement("p");
    state.className = "album-state" + (isError ? " album-state-error" : "");
    state.textContent = message;
    timeline.replaceChildren(state);
  };

  const createThumb = (item, alt, ariaLabel) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "album-thumb";
    button.setAttribute("aria-label", ariaLabel);

    const image = document.createElement("img");
    image.src = item.thumbUrl;
    image.alt = alt;
    image.loading = "lazy";
    image.decoding = "async";
    if (item.width && item.height) {
      image.width = item.width;
      image.height = item.height;
    }

    button.append(image);
    button.addEventListener("click", () => window.PhotoViewer.open(item.fullUrl, "photo", item.id));
    return button;
  };

  const renderGroups = (groups) => {
    const fragment = document.createDocumentFragment();
    for (const group of groups) {
      const dateLabel = formatDate(group.date);
      const section = document.createElement("section");
      section.className = "album-group";

      const date = document.createElement("h2");
      date.className = "album-date";
      date.textContent = dateLabel;

      const grid = document.createElement("div");
      grid.className = "album-grid";

      for (const item of group.items) {
        grid.append(createThumb(item, dateLabel + "的活动照片", "查看 " + dateLabel + " 的照片"));
      }

      section.append(date, grid);
      fragment.append(section);
    }

    timeline.replaceChildren(fragment);
  };

  const load = async () => {
    try {
      const response = await fetch("/api/album", { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const groups = Array.isArray(data.groups) ? data.groups : [];
      if (groups.length === 0) {
        showState("还没有照片，欢迎上传第一张。");
        return;
      }

      renderGroups(groups);
    } catch {
      showState("相册暂时加载失败，请稍后再试。", true);
    }
  };

  load();
})();
