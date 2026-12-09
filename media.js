// X can expose a GIF through a video URL or through its poster.
function identifyGif(value) {
  if (!value) return null;

  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;

  if (url.hostname === "video.twimg.com") {
    const match = /^\/tweet_video\/([\w-]+)\.mp4$/.exec(url.pathname);
    if (match) return { url: url.href, id: match[1], convert: true };
  }

  if (url.hostname === "pbs.twimg.com") {
    const poster = /^\/tweet_video_thumb\/([\w-]+)(?:\.(?:jpg|jpeg|png|webp))?$/.exec(url.pathname);
    if (poster) {
      const id = poster[1];
      return { url: `https://video.twimg.com/tweet_video/${id}.mp4`, id, convert: true };
    }

    const image = /^\/media\/([\w-]+)(?:\.(gif)(?::[\w-]+)?)?$/i.exec(url.pathname);
    if (image && (image[2] || url.searchParams.get("format") === "gif")) {
      return { url: url.href, id: image[1], convert: false };
    }
  }

  return null;
}
