(() => {
  const form = document.querySelector("[data-gallery-upload-form]");
  if (!form) {
    return;
  }

  const authorInput = form.querySelector("[data-gallery-author]");
  const input = form.querySelector("[data-gallery-file]");
  const selection = form.querySelector("[data-gallery-selection]");
  const status = form.querySelector("[data-gallery-status]");
  const submit = form.querySelector("button[type='submit']");

  const formatSize = (bytes) => {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    }

    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  };

  const getFile = () => {
    const files = Array.from(input.files || []);
    return files.length > 0 ? files[0] : null;
  };

  const isAllowedType = (file) => {
    if (file.type === "image/jpeg" || file.type === "image/png") {
      return true;
    }

    return /\.(jpe?g|png)$/i.test(file.name);
  };

  const validate = (author, file) => {
    if (!author) {
      return "请填写作者名。";
    }

    if (author.length > 40) {
      return "作者名需要 1 到 40 个字。";
    }

    if (!file) {
      return "请选择一张作品图片。";
    }

    if (!isAllowedType(file)) {
      return "只能提交 JPG 或 PNG 图片。";
    }

    return "";
  };

  const showStatus = (message, state = "") => {
    status.textContent = message;
    if (state) {
      status.dataset.state = state;
    } else {
      delete status.dataset.state;
    }
  };

  const renderSelection = () => {
    const file = getFile();
    const fragment = document.createDocumentFragment();
    if (file) {
      const row = document.createElement("div");
      row.className = "upload-file";

      const name = document.createElement("span");
      name.className = "upload-file-name";
      name.textContent = file.name;

      const size = document.createElement("span");
      size.className = "upload-file-size";
      size.textContent = formatSize(file.size);

      row.append(name, size);
      fragment.append(row);
    }

    selection.replaceChildren(fragment);
    submit.disabled = !file;
  };

  input.addEventListener("change", () => {
    showStatus("");
    renderSelection();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const author = authorInput.value.trim();
    const file = getFile();
    const error = validate(author, file);
    if (error) {
      showStatus(error, "error");
      return;
    }

    const formData = new FormData();
    formData.append("author", author);
    formData.append("image", file, file.name);

    submit.disabled = true;
    showStatus("正在提交，请稍候……");
    try {
      const response = await fetch("/api/gallery", { method: "POST", body: formData });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.status === 429) {
        showStatus("提交太频繁，请稍后再试。", "error");
        return;
      }

      if (!response.ok) {
        showStatus(data?.error || "提交失败，请稍后再试。", "error");
        return;
      }

      showStatus("已提交，等待管理员审核。", "success");
      form.reset();
      renderSelection();
    } catch {
      showStatus("提交失败，请稍后再试。", "error");
    } finally {
      if (getFile()) {
        submit.disabled = false;
      }
    }
  });

  const authReady = window.LunzhongAuthReady || Promise.resolve("");
  authReady.then((username) => {
    if (username && !authorInput.value) {
      authorInput.value = username;
    }
  });

  renderSelection();
})();
