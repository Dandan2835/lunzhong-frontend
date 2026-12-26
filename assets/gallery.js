(() => {
  const list = document.querySelector("[data-gallery-list]");
  if (!list) {
    return;
  }

  const showState = (message, isError = false) => {
    const state = document.createElement("p");
    state.className = "album-state" + (isError ? " album-state-error" : "");
    state.textContent = message;
    list.replaceChildren(state);
  };

  const makeThumb = (item, author) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "album-thumb";
    button.setAttribute("aria-label", "查看 " + author + " 的作品");

    const image = document.createElement("img");
    image.src = item.thumbUrl;
    image.alt = author + " 的画廊作品";
    image.loading = "lazy";
    image.decoding = "async";
    if (item.width && item.height) {
      image.width = item.width;
      image.height = item.height;
    }

    button.append(image);
    button.addEventListener("click", () => window.PhotoViewer.open(item.fullUrl, "gallery", item.id));
    return button;
  };

  const renderGroups = (groups) => {
    const fragment = document.createDocumentFragment();
    for (const group of groups) {
      const section = document.createElement("section");
      section.className = "gallery-group";

      const author = document.createElement("h2");
      author.className = "gallery-author";
      author.textContent = group.author;

      const grid = document.createElement("div");
      grid.className = "gallery-grid";
      for (const item of group.items) {
        grid.append(makeThumb(item, group.author));
      }

      section.append(author, grid);
      fragment.append(section);
    }

    list.replaceChildren(fragment);
  };

  const load = async () => {
    try {
      const response = await fetch("/api/gallery", { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }

      const data = await response.json();
      const groups = Array.isArray(data.groups) ? data.groups : [];
      if (groups.length === 0) {
        showState("还没有画廊作品，欢迎提交第一张。");
        return;
      }

      renderGroups(groups);
    } catch {
      showState("画廊暂时加载失败，请稍后再试。", true);
    }
  };

  load();
})();
