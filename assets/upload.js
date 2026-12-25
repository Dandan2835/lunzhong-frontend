(() => {
  const form = document.querySelector("[data-upload-form]");
  if (!form) {
    return;
  }

  const input = form.querySelector("[data-upload-files]");
  const selection = form.querySelector("[data-upload-selection]");
  const status = form.querySelector("[data-upload-status]");
  const submit = form.querySelector("button[type='submit']");
  const maxFiles = 9;
  const maxBytes = 10 * 1024 * 1024;

  const formatSize = (bytes) => {
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    }

    return Math.max(1, Math.round(bytes / 1024)) + " KB";
  };

  const getFiles = () => Array.from(input.files || []);

  const isAllowedType = (file) => {
    if (file.type === "image/jpeg" || file.type === "image/png") {
      return true;
    }

    return /\.(jpe?g|png)$/i.test(file.name);
  };

  const validate = (files) => {
    if (files.length === 0) {
      return "请选择至少一张照片。";
    }

    if (files.length > maxFiles) {
      return "一次最多上传 " + maxFiles + " 张照片。";
    }

    for (const file of files) {
      if (!isAllowedType(file)) {
        return "只能上传 JPG 或 PNG 图片。";
      }

      if (file.size > maxBytes) {
        return "单张图片不能超过 10MB。";
      }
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
    const files = getFiles();
    const fragment = document.createDocumentFragment();
    for (const file of files) {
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
    submit.disabled = files.length === 0;
  };

  input.addEventListener("change", () => {
    showStatus("");
    renderSelection();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const files = getFiles();
    const error = validate(files);
    if (error) {
      showStatus(error, "error");
      return;
    }

    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file, file.name);
    }

    submit.disabled = true;
    showStatus("正在上传，请稍候……");
    try {
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.status === 429) {
        showStatus("上传太频繁，请稍后再试。", "error");
        return;
      }

      if (!data) {
        showStatus("上传失败，请稍后再试。", "error");
        return;
      }

      const accepted = Number(data.accepted) || 0;
      const errors = Array.isArray(data.errors) ? data.errors : [];
      const errorText = errors
        .map((item) => (item.name ? item.name + "：" : "") + item.message)
        .join("；");

      if (accepted > 0) {
        showStatus("已提交 " + accepted + " 张，等待管理员审核。" + (errorText ? " 其他未通过：" + errorText : ""), "success");
        form.reset();
        renderSelection();
        return;
      }

      showStatus(errorText || "上传失败，请稍后再试。", "error");
    } catch {
      showStatus("上传失败，请稍后再试。", "error");
    } finally {
      if (getFiles().length > 0) {
        submit.disabled = false;
      }
    }
  });

  renderSelection();
})();
