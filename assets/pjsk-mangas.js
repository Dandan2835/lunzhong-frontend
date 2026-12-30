(() => {
  const MANGA_FIRST = 1;
  const MANGA_LAST = 392;

  const imageUrl = (episode) => "https://moe.exmeaning.com/mangas/" + episode + ".webp";
  const sourceUrl = (episode) => "https://pjsk.moe/zh-cn/manga/" + episode + "/";
  const readUrl = (episode) => "/pjsk/mangas/read/?episode=" + episode;
  const episodeLabel = (episode) => "第 " + episode + " 话";

  /* ---------- 列表页 ---------- */

  const grid = document.querySelector("[data-manga-grid]");
  if (grid) {
    const episodes = [];
    for (let episode = MANGA_LAST; episode >= MANGA_FIRST; episode -= 1) {
      episodes.push(episode);
    }

    const makeCard = (episode) => {
      const card = document.createElement("a");
      card.className = "manga-card";
      card.href = readUrl(episode);
      card.setAttribute("aria-label", "阅读四格漫画 " + episodeLabel(episode));

      const media = document.createElement("div");
      media.className = "manga-card-media";

      const thumb = document.createElement("img");
      thumb.src = imageUrl(episode);
      thumb.alt = "四格漫画 " + episodeLabel(episode);
      thumb.loading = "lazy";
      thumb.decoding = "async";
      thumb.addEventListener("error", () => {
        media.classList.add("is-broken");
        media.textContent = "图片加载失败";
      });
      media.append(thumb);

      const body = document.createElement("div");
      body.className = "manga-card-body";

      const label = document.createElement("span");
      label.className = "manga-card-episode";
      label.textContent = episodeLabel(episode);

      const hint = document.createElement("span");
      hint.className = "manga-card-hint";
      hint.textContent = "阅读";

      body.append(label, hint);
      card.append(media, body);
      return card;
    };

    /* 分批渲染：先放一小批，滚动到底部附近再追加，降低瞬时加载压力 */
    const BATCH = 12;
    let cursor = 0;

    const appendBatch = () => {
      const slice = episodes.slice(cursor, cursor + BATCH);
      if (!slice.length) {
        return false;
      }
      const fragment = document.createDocumentFragment();
      slice.forEach((episode) => fragment.append(makeCard(episode)));
      grid.append(fragment);
      cursor += slice.length;
      return cursor < episodes.length;
    };

    appendBatch();

    if ("IntersectionObserver" in window) {
      const sentinel = document.createElement("div");
      sentinel.className = "manga-sentinel";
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
    return;
  }

  /* ---------- 阅读页 ---------- */

  const image = document.querySelector("[data-manga-image]");
  if (!image) {
    return;
  }

  const stage = image.parentElement;
  const prevLink = document.querySelector("[data-manga-prev]");
  const nextLink = document.querySelector("[data-manga-next]");
  const input = document.querySelector("[data-manga-input]");
  const sourceLink = document.querySelector("[data-manga-source]");
  const note = document.querySelector("[data-manga-note]");

  const clampEpisode = (value) => {
    if (!Number.isFinite(value)) {
      return null;
    }
    const rounded = Math.round(value);
    if (rounded < MANGA_FIRST || rounded > MANGA_LAST) {
      return null;
    }
    return rounded;
  };

  const currentEpisode = () => {
    const raw = new URLSearchParams(window.location.search).get("episode");
    const parsed = Number.parseInt(raw || "", 10);
    return clampEpisode(parsed);
  };

  const setLinkState = (link, episode) => {
    if (!link) {
      return;
    }
    if (episode === null) {
      link.removeAttribute("href");
      link.setAttribute("aria-disabled", "true");
      return;
    }
    link.href = readUrl(episode);
    link.removeAttribute("aria-disabled");
  };

  const render = (episode) => {
    if (episode === null) {
      stage.classList.add("is-broken");
      stage.textContent = "没有找到这一话。";
      if (input) {
        input.value = "";
      }
      if (note) {
        note.hidden = true;
      }
      setLinkState(prevLink, null);
      setLinkState(nextLink, null);
      if (sourceLink) {
        sourceLink.href = sourceUrl(MANGA_LAST);
      }
      return;
    }

    stage.classList.remove("is-broken");
    if (!stage.contains(image)) {
      stage.replaceChildren(image);
    }
    image.src = imageUrl(episode);
    image.alt = "四格漫画 " + episodeLabel(episode);

    if (input) {
      input.value = String(episode);
    }
    if (note) {
      note.hidden = true;
    }
    if (sourceLink) {
      sourceLink.href = sourceUrl(episode);
    }

    setLinkState(prevLink, episode > MANGA_FIRST ? episode - 1 : null);
    setLinkState(nextLink, episode < MANGA_LAST ? episode + 1 : null);

    document.title = episodeLabel(episode) + "｜仑中音游总部";
  };

  const go = (episode) => {
    const target = clampEpisode(episode);
    if (target === null) {
      if (note) {
        note.textContent = "话数范围 " + MANGA_FIRST + " – " + MANGA_LAST + "。";
        note.hidden = false;
      }
      return;
    }
    window.location.href = readUrl(target);
  };

  image.addEventListener("error", () => {
    stage.classList.add("is-broken");
    stage.textContent = "图片加载失败，请稍后再试。";
  });

  if (input) {
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        go(Number.parseInt(input.value, 10));
      }
    });
  }

  const episode = currentEpisode();
  render(episode);
})();
