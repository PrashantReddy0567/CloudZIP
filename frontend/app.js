const PRESIGN_URL = window.CLOUDZIP_CONFIG?.presignApiUrl?.trim();

const form = document.getElementById("uploadForm");
const uploadBox = document.querySelector(".upload-box");
const fileInput = document.getElementById("fileInput");
const fileStatus = document.getElementById("fileStatus");
const uploadBtn = document.getElementById("uploadBtn");
const msg = document.getElementById("msg");

function setMsg(text, type = "") {
  msg.textContent = text;
  msg.className = type ? `msg-box ${type}` : "msg-box";
}

function handleFileSelection(file) {
  if (!file) {
    fileStatus.textContent = "or drop images here";
    uploadBtn.disabled = true;
    return;
  }
  const sizeKB = (file.size / 1024).toFixed(1);
  fileStatus.textContent = `${file.name} (${sizeKB} KB)`;
  uploadBtn.disabled = false;
  setMsg("");
}

fileInput.addEventListener("change", () => {
  handleFileSelection(fileInput.files[0]);
});

["dragenter", "dragover"].forEach((eventName) => {
  uploadBox.addEventListener(eventName, (e) => {
    e.preventDefault();
    uploadBox.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  uploadBox.addEventListener(eventName, (e) => {
    e.preventDefault();
    uploadBox.classList.remove("dragover");
  });
});

uploadBox.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (!file) return;
  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  handleFileSelection(file);
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const file = fileInput.files[0];
  if (!file) {
    setMsg("Pick an image first.", "err");
    return;
  }
  if (!PRESIGN_URL) {
    setMsg("Upload API is not configured. Set presignApiUrl in config.js.", "err");
    return;
  }

  const contentType = file.type || "image/jpeg";
  uploadBtn.disabled = true;
  setMsg("Requesting upload URL...");

  try {
    const res = await fetch(PRESIGN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name,
        contentType,
      }),
    });

    if (!res.ok) throw new Error();
    const { uploadUrl } = await res.json();

    setMsg("Uploading to S3...");
    let put = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    });

    if (put.status === 403) {
      put = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
      });
    }

    if (!put.ok) throw new Error();
    setMsg("Uploaded successfully", "ok");
  } catch {
    setMsg("Upload failed.", "err");
    uploadBtn.disabled = false;
  }
});