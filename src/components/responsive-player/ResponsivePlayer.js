import React, {useState} from "react";
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
} from "../../cookieConsent/youtube";
import "../CookieConsent.css";

function ResponsivePlayer({url, loop}) {
  const [activated, setActivated] = useState(false);
  const videoId = extractYouTubeVideoId(url);
  const embedUrl = videoId
    ? buildYouTubeNoCookieEmbedUrl(videoId, {loop: Boolean(loop)})
    : null;

  if (!embedUrl) {
    const safeHttpUrl =
      typeof url === "string" && /^https?:\/\//i.test(url) ? url : null;
    return (
      <div className="kcc-yt-facade">
        <div className="kcc-yt-facade__content">
          <p className="kcc-yt-facade__text">
            External video content is not loaded automatically.
          </p>
          {safeHttpUrl && (
            <a
              href={safeHttpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="kcc-yt-facade__ext"
            >
              Open video
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="kcc-yt-facade">
      {activated ? (
        <iframe
          className="kcc-yt-iframe"
          src={embedUrl}
          title="YouTube video player"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <div
          className="kcc-yt-facade__content"
          data-testid="youtube-click-to-load-card"
        >
          <p className="kcc-yt-facade__text">
            This video is hosted on YouTube. Clicking Play loads the
            privacy-enhanced player from youtube-nocookie.com.
          </p>
          <div className="kcc-yt-facade__actions">
            <button
              type="button"
              data-testid="youtube-click-to-load"
              className="kcc-btn kcc-btn--primary"
              onClick={() => setActivated(true)}
            >
              Play video
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="kcc-yt-facade__ext"
            >
              Watch on YouTube
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default ResponsivePlayer;
