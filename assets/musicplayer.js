(() => {
  const audio = document.querySelector("[data-mp-audio]");
  const root = document.querySelector(".mp-player");
  if (!audio || !root) {
    return;
  }

  /* 歌曲数据地址，后续可替换为 CDN 地址 */
  const SONG_DATA_URL = "/assets/pjsk-songs.json";

  /* 歌曲来源列表，后续有资源后追加 */
  const SOURCES = [
    { id: "pjsk", name: "初音未来：缤纷舞台" }
  ];

  const cover = document.querySelector("[data-mp-cover]");
  const title = document.querySelector("[data-mp-title]");
  const artist = document.querySelector("[data-mp-artist]");
  const progress = document.querySelector("[data-mp-progress]");
  const fill = document.querySelector("[data-mp-fill]");
  const thumb = document.querySelector("[data-mp-thumb]");
  const seek = document.querySelector("[data-mp-seek]");
  const currentEl = document.querySelector("[data-mp-current]");
  const durationEl = document.querySelector("[data-mp-duration]");
  const toggleBtn = document.querySelector("[data-mp-toggle]");
  const prevBtn = document.querySelector("[data-mp-prev]");
  const nextBtn = document.querySelector("[data-mp-next]");
  const list = document.querySelector("[data-mp-list]");
  const searchInput = document.querySelector("[data-mp-search]");
  const lyricsEl = document.querySelector("[data-mp-lyrics]");
  const sourceList = document.querySelector("[data-mp-source-list]");
  const sourceCurrent = document.querySelector("[data-mp-source-current]");

  let songs = [];
  let currentIndex = -1;
  let currentSource = SOURCES[0] ? SOURCES[0].id : "";

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "0:00";
    }
    const total = Math.floor(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + String(s).padStart(2, "0");
  };

  const setEmpty = (el, message) => {
    el.replaceChildren();
    const p = document.createElement("p");
    p.className = "mp-empty";
    p.textContent = message;
    el.append(p);
  };

  const renderSources = () => {
    if (!sourceList) {
      return;
    }
    sourceList.replaceChildren();
    SOURCES.forEach((source) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mp-source-item" + (source.id === currentSource ? " is-current" : "");
      btn.textContent = source.name;
      btn.addEventListener("click", () => {
        if (source.id === currentSource) {
          return;
        }
        currentSource = source.id;
        renderSources();
        loadSongs();
      });
      li.append(btn);
      sourceList.append(li);
    });
    if (sourceCurrent) {
      const active = SOURCES.find((s) => s.id === currentSource);
      sourceCurrent.textContent = active ? active.name : "";
    }
  };

  const setControlsEnabled = (enabled) => {
    [toggleBtn, prevBtn, nextBtn].forEach((btn) => {
      if (btn) {
        btn.disabled = !enabled;
      }
    });
    if (seek) {
      seek.disabled = !enabled;
    }
  };

  const clearNowPlaying = (message) => {
    if (title) {
      title.textContent = message;
    }
    if (artist) {
      artist.hidden = true;
      artist.textContent = "";
    }
    if (cover) {
      cover.removeAttribute("src");
      cover.parentElement.classList.remove("has-cover");
    }
    if (currentEl) {
      currentEl.textContent = "0:00";
    }
    if (durationEl) {
      durationEl.textContent = "0:00";
    }
    if (fill) {
      fill.style.width = "0%";
    }
    if (thumb) {
      thumb.style.left = "0%";
    }
    if (toggleBtn) {
      toggleBtn.classList.remove("is-playing");
      toggleBtn.setAttribute("aria-label", "播放");
    }
    setControlsEnabled(false);
    if (lyricsEl) {
      setEmpty(lyricsEl, "暂无歌词");
    }
  };

  const loadSong = (index, autoplay) => {
    if (index < 0 || index >= songs.length) {
      currentIndex = -1;
      clearNowPlaying("暂无乐曲");
      return;
    }
    const song = songs[index];
    currentIndex = index;

    const songTitle = (song.title || "").trim();
    if (title) {
      title.textContent = songTitle || "未命名乐曲";
    }
    if (artist) {
      const a = (song.artist || "").trim();
      artist.textContent = a;
      artist.hidden = !a;
    }
    if (cover) {
      const c = (song.cover || "").trim();
      if (c) {
        cover.src = c;
        cover.parentElement.classList.add("has-cover");
      } else {
        cover.removeAttribute("src");
        cover.parentElement.classList.remove("has-cover");
      }
    }
    const audioUrl = (song.audio || "").trim();
    if (audioUrl) {
      audio.src = audioUrl;
      if (autoplay) {
        audio.play().catch(() => {});
      }
    } else {
      audio.removeAttribute("src");
      audio.load();
    }

    if (lyricsEl) {
      const l = (song.lyrics || "").trim();
      lyricsEl.textContent = l;
      if (!l) {
        setEmpty(lyricsEl, "暂无歌词");
      }
    }

    setControlsEnabled(Boolean(audioUrl));
    updateProgress();
    renderList();
  };

  const updateProgress = () => {
    const duration = audio.duration;
    const current = audio.currentTime;
    if (currentEl) {
      currentEl.textContent = formatTime(current);
    }
    if (durationEl) {
      durationEl.textContent = formatTime(duration);
    }
    const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
    if (fill) {
      fill.style.width = pct + "%";
    }
    if (thumb) {
      thumb.style.left = pct + "%";
    }
    if (seek && duration > 0) {
      seek.value = String((current / duration) * 100);
    }
  };

  const renderList = () => {
    if (!list) {
      return;
    }
    const keyword = (searchInput ? searchInput.value : "").trim().toLowerCase();
    const filtered = songs
      .map((song, index) => ({ song, index }))
      .filter(({ song }) => {
        if (!keyword) {
          return true;
        }
        const haystack = ((song.title || "") + " " + (song.artist || "")).toLowerCase();
        return haystack.indexOf(keyword) !== -1;
      });

    if (songs.length === 0) {
      const li = document.createElement("li");
      li.className = "mp-empty";
      li.textContent = "暂无乐曲";
      list.replaceChildren(li);
      return;
    }
    if (filtered.length === 0) {
      const li = document.createElement("li");
      li.className = "mp-empty";
      li.textContent = "没有匹配的乐曲";
      list.replaceChildren(li);
      return;
    }

    const items = filtered.map(({ song, index }) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mp-list-item" + (index === currentIndex ? " is-current" : "");

      const idx = document.createElement("span");
      idx.className = "mp-list-index";
      idx.textContent = String(index + 1).padStart(2, "0");

      const t = document.createElement("span");
      t.className = "mp-list-title";
      t.textContent = (song.title || "").trim() || "未命名乐曲";

      btn.append(idx, t);

      const a = (song.artist || "").trim();
      if (a) {
        const ar = document.createElement("span");
        ar.className = "mp-list-artist";
        ar.textContent = a;
        btn.append(ar);
      }

      btn.addEventListener("click", () => loadSong(index, true));
      li.append(btn);
      return li;
    });
    list.replaceChildren(...items);
  };

  const loadSongs = async () => {
    let data = null;
    try {
      const url = SONG_DATA_URL + "?source=" + encodeURIComponent(currentSource);
      const response = await fetch(url, { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }
      data = await response.json();
    } catch {
      songs = [];
      currentIndex = -1;
      clearNowPlaying("乐曲加载失败");
      renderList();
      return;
    }

    if (Array.isArray(data)) {
      songs = data;
    } else if (data && Array.isArray(data.songs)) {
      songs = data.songs;
    } else {
      songs = [];
    }

    currentIndex = -1;
    if (songs.length === 0) {
      clearNowPlaying("暂无乐曲");
      renderList();
      return;
    }

    loadSong(0, false);
  };

  /* 播放控制 */
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      if (!audio.src) {
        return;
      }
      if (audio.paused) {
        audio.play().catch(() => {});
      } else {
        audio.pause();
      }
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      if (songs.length === 0) {
        return;
      }
      loadSong((currentIndex - 1 + songs.length) % songs.length, true);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      if (songs.length === 0) {
        return;
      }
      loadSong((currentIndex + 1) % songs.length, true);
    });
  }

  audio.addEventListener("play", () => {
    if (toggleBtn) {
      toggleBtn.classList.add("is-playing");
      toggleBtn.setAttribute("aria-label", "暂停");
    }
  });
  audio.addEventListener("pause", () => {
    if (toggleBtn) {
      toggleBtn.classList.remove("is-playing");
      toggleBtn.setAttribute("aria-label", "播放");
    }
  });
  audio.addEventListener("timeupdate", updateProgress);
  audio.addEventListener("loadedmetadata", updateProgress);
  audio.addEventListener("ended", () => {
    if (songs.length > 1) {
      loadSong((currentIndex + 1) % songs.length, true);
    } else {
      audio.pause();
      audio.currentTime = 0;
    }
  });

  if (seek) {
    seek.addEventListener("input", () => {
      const duration = audio.duration;
      if (Number.isFinite(duration) && duration > 0) {
        const pct = Number(seek.value);
        audio.currentTime = (pct / 100) * duration;
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", renderList);
  }

  renderSources();
  loadSongs();
})();
