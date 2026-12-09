import { GIFEncoder, applyPalette, quantize } from "./vendor/gifenc.esm.js";

const MAX_SIDE = 640;
const FRAMES_PER_SECOND = 15;
const MAX_FRAMES = 300;
let converting = false;

function mediaEvent(video, name, start) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error(`Timed out: ${name}`)), 12000);
    const onReady = () => finish();
    const onError = () => finish(new Error(video.error?.message || "Could not decode video"));
    function finish(error) {
      clearTimeout(timeout);
      video.removeEventListener(name, onReady);
      video.removeEventListener("error", onError);
      if (error) reject(error);
      else resolve();
    }
    video.addEventListener(name, onReady);
    video.addEventListener("error", onError);
    start();
  });
}

async function encodeGif(source) {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  const sourceUrl = URL.createObjectURL(source);

  try {
    await mediaEvent(video, "loadeddata", () => { video.src = sourceUrl; });
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !video.videoWidth || !video.videoHeight) {
      throw new Error("Invalid video dimensions or duration");
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const { width, height } = canvas;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const gif = GIFEncoder();
    const frameCount = Math.min(MAX_FRAMES, Math.ceil(duration * FRAMES_PER_SECOND));
    const frameDuration = duration / frameCount;

    for (let frame = 0; frame < frameCount; frame++) {
      if (frame) {
        await mediaEvent(video, "seeked", () => { video.currentTime = frame * frameDuration; });
      }
      ctx.drawImage(video, 0, 0, width, height);
      const { data } = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      const indexed = applyPalette(data, palette);
      const delay = (Math.round((frame + 1) * frameDuration * 100) -
        Math.round(frame * frameDuration * 100)) * 10;
      gif.writeFrame(indexed, width, height, { palette, delay: Math.max(20, delay), repeat: 0 });
    }

    gif.finish();
    return new Blob([gif.bytesView()], { type: "image/gif" });
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(sourceUrl);
  }
}

async function convert({ url, id }, tabId, frameId) {
  let blobUrl;
  let saved = false;
  try {
    const response = await fetch(url, {
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error(`Media returned HTTP ${response.status}`);
    blobUrl = URL.createObjectURL(await encodeGif(await response.blob()));
    const reply = await chrome.runtime.sendMessage({ type: "gif-ready", blobUrl, id, tabId, frameId });
    saved = reply?.saved === true;
  } catch (error) {
    console.error("Could not convert X GIF", error);
    await chrome.runtime.sendMessage({ type: "gif-failed", tabId, frameId }).catch(() => {});
  } finally {
    if (blobUrl && !saved) URL.revokeObjectURL(blobUrl);
    converting = false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || sender.tab) return;
  if (message.type === "revoke-gif") URL.revokeObjectURL(message.url);
  if (message.type !== "convert-gif") return;

  const media = identifyGif(message.url);
  if (converting || !media?.convert) {
    respond({ started: false });
    return;
  }
  converting = true;
  respond({ started: true });
  void convert(media, message.tabId, message.frameId);
});
