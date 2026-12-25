(() => {
  const timeline = document.querySelector("[data-album-timeline]");
  if (!timeline) {
    return;
  }

  const lightbox = document.createElement("div");
  lightbox.className = "album-lightbox";
  lightbox.hidden = true;
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "照片预览");

  const lightboxImage = document.createElement("img");
  lightboxImage.alt = "照片大图";

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "album-lightbox-close";
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "关闭");

  lightbox.append(lightboxImage, closeButton);
  document.body.append(lightbox);

  let lastFocused = null;

  const openLightbox = (url) => {
    lightboxImage.src = url;
    lightbox.hidden = false;
    document.body.classList.add("lightbox-open");
    lastFocused = document.activeElement;
    closeButton.focus();
  };

  const closeLightbox = () => {
    lightbox.hidden = true;
    lightboxImage.removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    if (lastFocused && typeof lastFocused.focus === "function") {
      lastFocused.focus();
    }
  };

  closeButton.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) {
      closeLightbox();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !lightbox.hidden) {
      closeLightbox();
    }
  });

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

  const renderGroups = (groups) => {
    const fragment = document.createDocumentFragment();
    for (const group of groups) {
      const section = document.createElement("section");
      section.className = "album-group";

      const date = document.createElement("h2");
      date.className = "album-date";
      date.textContent = formatDate(group.date);

      const grid = document.createElement("div");
      grid.className = "album-grid";

      for (const item of group.items) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "album-thumb";
        button.setAttribute("aria-label", "查看 " + formatDate(group.date) + " 的照片");

        const image = document.createElement("img");
        image.src = item.thumbUrl;
        image.alt = formatDate(group.date) + "的活动照片";
        image.loading = "lazy";
        image.decoding = "async";
        if (item.width && item.height) {
          image.width = item.width;
          image.height = item.height;
        }

        button.append(image);
        button.addEventListener("click", () => openLightbox(item.fullUrl));
        grid.append(button);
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
