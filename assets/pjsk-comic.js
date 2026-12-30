(() => {
  const grid = document.querySelector("[data-comic-grid]");
  if (!grid) {
    return;
  }

  const CDN_BASE = "https://storage.pjsk.moe/cn/comic/one_frame/";
  const COMIC_FIRST = 1;
  const COMIC_LAST = 68;

  const fileFor = (id) => CDN_BASE + "comic_" + String(id).padStart(4, "0") + ".png";
  const labelFor = (id) => "#" + id;

  const ids = [];
  for (let id = COMIC_LAST; id >= COMIC_FIRST; id -= 1) {
    ids.push(id);
  }

  const viewer = document.querySelector("[data-comic-viewer]");
  const stage = document.querySelector("[data-comic-stage]");
  const image = document.querySelector("[data-comic-image]");
  const label = document.querySelector("[data-comic-label]");
  const closeButton = document.querySelector("[data-comic-close]");
  const downloadLink = document.querySelector("[data-comic-download]");

  const showState = (message) => {
    const state = document.createElement("p");
    state.className = "comic-state";
    state.textContent = message;
    grid.replaceChildren(state);
  };

  const makeCard = (id) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "comic-card";
    card.setAttribute("aria-label", "查看单格漫画 " + labelFor(id));

    const media = document.createElement("div");
    media.className = "comic-card-media";

    const thumb = document.createElement("img");
    thumb.src = fileFor(id);
    thumb.alt = "单格漫画 " + labelFor(id);
    thumb.loading = "lazy";
    thumb.decoding = "async";
    thumb.addEventListener("error", () => {
      media.classList.add("is-broken");
      media.textContent = "图片加载失败";
    });
    media.append(thumb);

    const body = document.createElement("div");
    body.className = "comic-card-body";

    const code = document.createElement("span");
    code.className = "comic-card-id";
    code.textContent = labelFor(id);

    const hint = document.createElement("span");
    hint.className = "comic-card-hint";
    hint.textContent = "查看大图";

    body.append(code, hint);
    card.append(media, body);

    card.addEventListener("click", () => openViewer(id));
    return card;
  };

  /* ---- 查看大图：缩放与平移 ---- */

  const state = {
    scale: 1,
    translateX: 0,
    translateY: 0,
    pointers: new Map(),
    pinchStartDistance: 0,
    pinchStartScale: 1,
    dragStartX: 0,
    dragStartY: 0,
    dragStartTranslateX: 0,
    dragStartTranslateY: 0,
    lastFocused: null
  };

  const MIN_SCALE = 1;
  const MAX_SCALE = 4;

  const applyTransform = () => {
    image.style.transform =
      "translate(" + state.translateX + "px, " + state.translateY + "px) scale(" + state.scale + ")";
  };

  const clampTranslate = () => {
    if (state.scale <= 1) {
      state.translateX = 0;
      state.translateY = 0;
      return;
    }

    const rect = image.getBoundingClientRect();
    const baseWidth = rect.width / state.scale;
    const baseHeight = rect.height / state.scale;
    const maxX = Math.max(0, (baseWidth * state.scale - baseWidth) / 2);
    const maxY = Math.max(0, (baseHeight * state.scale - baseHeight) / 2);
    state.translateX = Math.min(maxX, Math.max(-maxX, state.translateX));
    state.translateY = Math.min(maxY, Math.max(-maxY, state.translateY));
  };

  const resetTransform = () => {
    state.scale = 1;
    state.translateX = 0;
    state.translateY = 0;
    applyTransform();
  };

  const zoomTo = (nextScale) => {
    state.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));
    clampTranslate();
    applyTransform();
  };

  const distanceBetween = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  const openViewer = (id) => {
    const src = fileFor(id);
    state.lastFocused = document.activeElement;
    image.src = src;
    image.alt = "单格漫画 " + labelFor(id);
    label.textContent = labelFor(id);
    downloadLink.href = src;
    downloadLink.setAttribute("download", "comic_" + String(id).padStart(4, "0") + ".png");
    downloadLink.removeAttribute("aria-disabled");
    resetTransform();
    viewer.hidden = false;
    document.body.style.overflow = "hidden";
    closeButton.focus();
  };

  const closeViewer = () => {
    if (viewer.hidden) {
      return;
    }
    viewer.hidden = true;
    image.removeAttribute("src");
    document.body.style.overflow = "";
    if (state.lastFocused && typeof state.lastFocused.focus === "function") {
      state.lastFocused.focus();
    }
  };

  closeButton.addEventListener("click", closeViewer);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !viewer.hidden) {
      closeViewer();
    }
  });

  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target === stage) {
        closeViewer();
        return;
      }
      stage.setPointerCapture(event.pointerId);
      state.pointers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });

      if (state.pointers.size === 2) {
        const [a, b] = Array.from(state.pointers.values());
        state.pinchStartDistance = distanceBetween(a, b);
        state.pinchStartScale = state.scale;
      } else if (state.pointers.size === 1) {
        state.dragStartX = event.clientX;
        state.dragStartY = event.clientY;
        state.dragStartTranslateX = state.translateX;
        state.dragStartTranslateY = state.translateY;
      }
    },
    { passive: true }
  );

  stage.addEventListener(
    "pointermove",
    (event) => {
      if (!state.pointers.has(event.pointerId)) {
        return;
      }
      state.pointers.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });

      if (state.pointers.size === 2) {
        const [a, b] = Array.from(state.pointers.values());
        const distance = distanceBetween(a, b);
        if (state.pinchStartDistance > 0) {
          zoomTo((distance / state.pinchStartDistance) * state.pinchStartScale);
        }
        return;
      }

      if (state.pointers.size === 1 && state.scale > 1) {
        state.translateX = state.dragStartTranslateX + (event.clientX - state.dragStartX);
        state.translateY = state.dragStartTranslateY + (event.clientY - state.dragStartY);
        clampTranslate();
        applyTransform();
      }
    },
    { passive: true }
  );

  const endPointer = (event) => {
    state.pointers.delete(event.pointerId);
    if (state.pointers.size < 2) {
      state.pinchStartDistance = 0;
    }
    if (state.pointers.size === 0) {
      state.dragStartX = 0;
      state.dragStartY = 0;
    }
  };

  stage.addEventListener("pointerup", endPointer);
  stage.addEventListener("pointercancel", endPointer);

  stage.addEventListener(
    "wheel",
    (event) => {
      if (viewer.hidden) {
        return;
      }
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomTo(state.scale * factor);
    },
    { passive: false }
  );

  stage.addEventListener("dblclick", () => {
    if (state.scale > 1) {
      resetTransform();
    } else {
      zoomTo(2);
    }
  });

  /* ---- 下载：优先用 blob 触发真实下载 ---- */

  downloadLink.addEventListener("click", async (event) => {
    const src = downloadLink.href;
    if (!src) {
      return;
    }

    event.preventDefault();
    try {
      const response = await fetch(src, { headers: { "Accept": "image/*" } });
      if (!response.ok) {
        throw new Error("download failed");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = downloadLink.getAttribute("download") || "comic.png";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(src, "_blank", "noopener");
    }
  });

  /* 分批渲染：先放一小批，滚动到底部附近再追加，降低瞬时加载压力 */
  const BATCH = 12;
  let cursor = 0;
  let sentinel = null;

  const appendBatch = () => {
    const slice = ids.slice(cursor, cursor + BATCH);
    if (!slice.length) {
      return false;
    }
    const fragment = document.createDocumentFragment();
    slice.forEach((id) => fragment.append(makeCard(id)));
    grid.append(fragment);
    cursor += slice.length;
    return cursor < ids.length;
  };

  appendBatch();

  if ("IntersectionObserver" in window) {
    sentinel = document.createElement("div");
    sentinel.className = "comic-sentinel";
    sentinel.setAttribute("aria-hidden", "true");
    grid.after(sentinel);
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) {
        return;
      }
      if (!appendBatch()) {
        observer.disconnect();
        sentinel.remove();
      }
    }, { rootMargin: "600px 0px" });
    observer.observe(sentinel);
  } else {
    while (appendBatch()) {
      /* 不支持 IntersectionObserver 时一次性补完 */
    }
  }
})();
