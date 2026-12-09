importScripts("media.js");

const menuId = "download-x-gif";
const offscreenPath = "offscreen.html";
const offscreenUrl = chrome.runtime.getURL(offscreenPath);
const blobPrefix = "blob:" + chrome.runtime.getURL("");
let creatingOffscreen;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: menuId,
      title: "下载 X 动图（GIF）",
      contexts: ["all"],
      documentUrlPatterns: chrome.runtime.getManifest().content_scripts[0].matches
    });
  });
});

async function ensureOffscreen() {
  if (!creatingOffscreen) {
    creatingOffscreen = (async () => {
      const contexts = await chrome.runtime.getContexts({
        contextTypes: ["OFFSCREEN_DOCUMENT"],
        documentUrls: [offscreenUrl]
      });
      if (!contexts.length) {
        await chrome.offscreen.createDocument({
          url: offscreenPath,
          reasons: ["BLOBS"],
          justification: "Decode X's video frames and create a local GIF download."
        });
      }
    })().finally(() => { creatingOffscreen = null; });
  }
  await creatingOffscreen;
}

function notify(tabId, frameId, text, persistent = false) {
  return chrome.tabs.sendMessage(tabId, { type: "gif-notice", text, persistent }, { frameId })
    .catch(() => {});
}

function saveGif(url, id) {
  return chrome.downloads.download({
    url,
    filename: `x-gif-${id}.gif`,
    conflictAction: "uniquify"
  });
}

async function downloadClickedGif(info, tab) {
  if (info.menuItemId !== menuId || tab?.id == null) return;
  const tabId = tab.id;
  const frameId = info.frameId ?? 0;

  try {
    const clickedUrl = await chrome.tabs.sendMessage(tabId, { type: "get-right-clicked-gif" }, { frameId })
      .catch(() => null);
    const media = identifyGif(clickedUrl) || identifyGif(info.srcUrl);
    if (!media) {
      await notify(tabId, frameId, "请在 X 帖子的 GIF 动图上右键。");
      return;
    }
    if (!media.convert) {
      await saveGif(media.url, media.id);
      await notify(tabId, frameId, "GIF 下载已开始。");
      return;
    }

    await ensureOffscreen();
    const reply = await chrome.runtime.sendMessage({
      type: "convert-gif", url: media.url, tabId, frameId
    });
    if (reply?.started) {
      await notify(tabId, frameId, "正在转换 GIF…", true);
    } else {
      await notify(tabId, frameId, "正在转换上一张 GIF，请稍后重试。");
    }
  } catch (error) {
    console.error("Could not start GIF download", error);
    await notify(tabId, frameId, "GIF 下载失败，请重试。");
  }
}

chrome.contextMenus.onClicked.addListener(downloadClickedGif);

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.url !== offscreenUrl) return;
  if (message.type !== "gif-ready" && message.type !== "gif-failed") return;

  (async () => {
    const { tabId, frameId, blobUrl, id } = message;
    if (message.type === "gif-ready" && blobUrl.startsWith(blobPrefix) && /^[\w-]+$/.test(id)) {
      try {
        await saveGif(blobUrl, id);
        await notify(tabId, frameId, "GIF 下载已开始。");
        respond({ saved: true });
        return;
      } catch (error) {
        console.error("GIF download failed", error);
      }
    }
    await notify(tabId, frameId, "无法下载这张 GIF，请重新加载动图后重试。");
    respond({ saved: false });
  })().catch((error) => {
    console.error(error);
    respond({ saved: false });
  });
  return true;
});

chrome.downloads.onChanged.addListener(async ({ id, state }) => {
  if (!state || !["complete", "interrupted"].includes(state.current)) return;
  const [download] = await chrome.downloads.search({ id });
  if (download?.byExtensionId === chrome.runtime.id && download.url.startsWith(blobPrefix)) {
    await chrome.runtime.sendMessage({ type: "revoke-gif", url: download.url }).catch(() => {});
  }
});
