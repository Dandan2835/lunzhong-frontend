(() => {
  const grid = document.querySelector("[data-song-grid]");
  if (!grid) {
    return;
  }

  /* 乐曲数据地址，后续可替换为 CDN 地址 */
  const SONG_DATA_URL = "/assets/pjsk-songs.json";

  const showState = (message) => {
    const state = document.createElement("p");
    state.className = "comic-state";
    state.textContent = message;
    grid.replaceChildren(state);
  };

  const text = (value) => (typeof value === "string" ? value.trim() : "");

  const makeCard = (song, index) => {
    const card = document.createElement("a");
    card.className = "song-card";
    card.href = "/musicplayer/?song=" + encodeURIComponent(text(song.id) || String(index + 1));

    const cover = document.createElement("div");
    cover.className = "song-card-cover";
    const coverUrl = text(song.cover);
    if (coverUrl) {
      const image = document.createElement("img");
      image.src = coverUrl;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      cover.append(image);
    }

    const body = document.createElement("div");
    body.className = "song-card-body";

    const title = document.createElement("p");
    title.className = "song-card-title";
    title.textContent = text(song.title) || "未命名乐曲";

    const artist = document.createElement("p");
    artist.className = "song-card-artist";
    artist.textContent = text(song.artist);

    body.append(title);
    if (artist.textContent) {
      body.append(artist);
    }

    const id = document.createElement("span");
    id.className = "song-card-id";
    id.textContent = "#" + (text(song.id) || String(index + 1));

    card.append(cover, body, id);
    return card;
  };

  const load = async () => {
    let songs = [];
    try {
      const response = await fetch(SONG_DATA_URL, { headers: { "Accept": "application/json" } });
      if (!response.ok) {
        throw new Error("load failed");
      }
      const data = await response.json();
      if (Array.isArray(data)) {
        songs = data;
      } else if (data && Array.isArray(data.songs)) {
        songs = data.songs;
      }
    } catch {
      showState("乐曲数据加载失败，请稍后再试。");
      return;
    }

    if (songs.length === 0) {
      showState("暂无乐曲数据");
      return;
    }

    grid.replaceChildren(...songs.map(makeCard));
  };

  load();
})();
