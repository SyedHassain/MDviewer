(function () {
  "use strict";

  var homeView = document.getElementById("home-view");
  var viewerView = document.getElementById("viewer-view");
  var dropZone = document.getElementById("drop-zone");
  var fileInput = document.getElementById("file-input");
  var fileName = document.getElementById("file-name");
  var content = document.getElementById("document-content");
  var status = document.getElementById("home-status");
  var backButton = document.getElementById("back-button");
  var acceptedExtension = /\.(?:md|markdown|txt)$/i;

  function showError(message) {
    status.textContent = message;
    status.classList.add("is-visible");
  }

  function resetToHome() {
    viewerView.hidden = true;
    homeView.hidden = false;
    fileInput.value = "";
    content.replaceChildren();
    status.textContent = "";
    status.classList.remove("is-visible");
    dropZone.focus();
  }

  function openFile(file) {
    if (!file) return;
    if (!acceptedExtension.test(file.name)) {
      showError("Choose a .md, .markdown, or .txt file.");
      return;
    }
    status.textContent = "Reading " + file.name + "…";
    status.classList.add("is-visible");
    var reader = new FileReader();
    reader.addEventListener("load", function () {
      if (typeof reader.result !== "string") {
        showError("This file could not be read as text.");
        return;
      }
      fileName.textContent = file.name;
      content.innerHTML = window.MarkdownRules.render(reader.result);
      homeView.hidden = true;
      viewerView.hidden = false;
      document.title = file.name + " — Markdown Viewer";
      backButton.focus();
    });
    reader.addEventListener("error", function () {
      showError("Could not read this file. Please try another file.");
    });
    reader.readAsText(file);
  }

  dropZone.addEventListener("click", function (event) {
    if (event.target !== fileInput) fileInput.click();
  });
  dropZone.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener("change", function () {
    openFile(fileInput.files && fileInput.files[0]);
  });
  ["dragenter", "dragover"].forEach(function (eventName) {
    dropZone.addEventListener(eventName, function (event) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      dropZone.classList.add("is-dragging");
    });
  });
  ["dragleave", "drop"].forEach(function (eventName) {
    dropZone.addEventListener(eventName, function (event) {
      event.preventDefault();
      dropZone.classList.remove("is-dragging");
    });
  });
  dropZone.addEventListener("drop", function (event) {
    openFile(event.dataTransfer.files && event.dataTransfer.files[0]);
  });
  backButton.addEventListener("click", function () {
    document.title = "Offline Markdown Viewer";
    resetToHome();
  });
}());
