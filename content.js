const postSelector = 'article, [data-testid="tweet"]';
let rightClickedGif = null;
let notice;
let noticeTimer;

function gifFromElement(element) {
  if (element instanceof HTMLVideoElement) {
    const sources = [element.currentSrc, element.src, element.poster];
    for (const source of element.querySelectorAll("source[src]")) {
      sources.push(source.src);
    }
    return sources.map(identifyGif).find(Boolean);
  }
  if (element instanceof HTMLImageElement) {
    return identifyGif(element.currentSrc || element.src);
  }
}

window.addEventListener("contextmenu", (event) => {
  rightClickedGif = null;
  if (!event.isTrusted || !(event.target instanceof Element)) return;

  // X places its play button over the video, even in players without a test id.
  const post = event.target.closest(postSelector);
  const coveredMedia = document.elementsFromPoint(event.clientX, event.clientY)
    .find((element) => element.matches("video, img") && element.closest(postSelector) === post);
  const media = gifFromElement(event.target) || gifFromElement(coveredMedia);
  if (media) {
    rightClickedGif = { url: media.url, page: location.href };
    event.stopImmediatePropagation(); // Keep the browser menu available over an X player.
  }
}, { capture: true });

function showNotice(text, persistent) {
  clearTimeout(noticeTimer);
  if (!notice?.isConnected) {
    notice = document.createElement("div");
    notice.setAttribute("role", "status");
    notice.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483647;" +
      "max-width:calc(100vw - 40px);box-sizing:border-box;padding:10px 16px;border-radius:10px;" +
      "background:#171a20;color:#fff;font:14px/1.5 system-ui;box-shadow:0 2px 12px #0005;" +
      "pointer-events:none";
    document.documentElement.append(notice);
  }
  notice.textContent = text;
  if (!persistent) noticeTimer = setTimeout(() => notice.remove(), 4500);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message.type === "get-right-clicked-gif") {
    respond(rightClickedGif?.page === location.href ? rightClickedGif.url : null);
    rightClickedGif = null;
  }
  if (message.type === "gif-notice") showNotice(message.text, message.persistent);
});
