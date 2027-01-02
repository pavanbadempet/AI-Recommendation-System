import React from "react";
import { Volume2 } from "lucide-react";
import { checkVideoCacheStatus, currentBackend, fetchTmdbTrailer } from "../api";
import { resolveBackdropUrl } from "../cinemaMeta";
import { handlePosterError } from "../movieHelpers";
import { KNOWN_TRAILERS } from "../trailers";
import type { Movie } from "../types";

export function TrailerFrame({
  movie,
  initialTrailerKey,
  interactive = false,
  heroMuted = true,
  onPlaybackChange,
  onTrailerResolved,
  onNoTrailer,
}: {
  movie: Movie;
  initialTrailerKey?: string | null;
  interactive?: boolean;
  heroMuted?: boolean;
  onPlaybackChange?: (playing: boolean) => void;
  onTrailerResolved?: (key: string) => void;
  onNoTrailer?: () => void;
}) {
  const [playing, setPlaying] = React.useState(true);
  const [isMuted, setIsMuted] = React.useState(!interactive);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(
    initialTrailerKey || movie.trailer_key || KNOWN_TRAILERS[movie.id] || null
  );
  const [videoError, setVideoError] = React.useState(false);
  const [isCached, setIsCached] = React.useState<boolean | null>(false);
  const [ytReady, setYtReady] = React.useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const ytIframeRef = React.useRef<HTMLIFrameElement>(null);
  const [isMobile, setIsMobile] = React.useState(() => typeof window !== "undefined" ? window.innerWidth <= 768 : false);
  const [isTabVisible, setIsTabVisible] = React.useState(true);

  const onPlaybackChangeRef = React.useRef(onPlaybackChange);
  onPlaybackChangeRef.current = onPlaybackChange;

  React.useEffect(() => {
    setYtReady(false);
    onPlaybackChangeRef.current?.(false);
  }, [movie.id, trailerKey]);

  React.useEffect(() => {
    if (interactive || !ytReady) return;
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({ event: "command", func: heroMuted ? "mute" : "unMute", args: [] }),
        "https://www.youtube-nocookie.com"
      );
    } catch {
      /* ignore cross-origin postMessage errors */
    }
  }, [interactive, heroMuted, ytReady]);

  React.useEffect(() => {
    if (interactive || !trailerKey || typeof window === "undefined") return;
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== "https://www.youtube-nocookie.com" && event.origin !== "https://www.youtube.com") {
        return;
      }
      if (ytIframeRef.current?.contentWindow && event.source !== ytIframeRef.current.contentWindow) {
        return;
      }
      let payload: { event?: string; info?: number | { playerState?: number } } | null = null;
      if (typeof event.data === "string") {
        try {
          payload = JSON.parse(event.data) as { event?: string; info?: number | { playerState?: number } };
        } catch {
          return;
        }
      } else if (event.data && typeof event.data === "object") {
        payload = event.data as { event?: string; info?: number | { playerState?: number } };
      }
      if (!payload) return;
      if (
        (payload.event === "onStateChange" && payload.info === 1) ||
        (payload.event === "infoDelivery" && typeof payload.info === "object" && payload.info?.playerState === 1)
      ) {
        setYtReady(true);
        onPlaybackChangeRef.current?.(true);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [interactive, trailerKey]);

  const sendYtHandshake = React.useCallback(() => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win || !trailerKey) return;
    try {
      win.postMessage(JSON.stringify({ event: "listening", id: trailerKey }), "https://www.youtube-nocookie.com");
      win.postMessage(
        JSON.stringify({ event: "command", func: "addEventListener", args: ["onStateChange"] }),
        "https://www.youtube-nocookie.com"
      );
    } catch {
      /* ignore cross-origin postMessage errors */
    }
  }, [trailerKey]);

  React.useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      const visible = document.visibilityState === "visible";
      setIsTabVisible(visible);
      if (!visible && videoRef.current) {
        videoRef.current.pause();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  React.useEffect(() => {
    const currentVideo = videoRef.current;
    return () => {
      if (currentVideo) {
        currentVideo.pause();
      }
    };
  }, []);

  const onTrailerResolvedRef = React.useRef(onTrailerResolved);
  onTrailerResolvedRef.current = onTrailerResolved;
  const onNoTrailerRef = React.useRef(onNoTrailer);
  onNoTrailerRef.current = onNoTrailer;

  React.useEffect(() => {
    const key = initialTrailerKey || movie.trailer_key || KNOWN_TRAILERS[movie.id] || null;
    setTrailerKey(key);
    if (key) {
      onTrailerResolvedRef.current?.(key);
      return;
    }

    let isMounted = true;
    fetchTmdbTrailer(movie.id)
      .then((resolvedKey) => {
        if (!isMounted) return;
        if (resolvedKey) {
          setTrailerKey(resolvedKey);
          onTrailerResolvedRef.current?.(resolvedKey);
        } else {
          onNoTrailerRef.current?.();
        }
      })
      .catch(() => {
        if (!isMounted) return;
        onNoTrailerRef.current?.();
      });

    return () => {
      isMounted = false;
    };
  }, [movie.id, movie.trailer_key, initialTrailerKey]);

  // Check if trailer is cached when trailerKey changes
  React.useEffect(() => {
    if (!trailerKey) {
      setIsCached(false);
      return;
    }
    checkVideoCacheStatus(trailerKey)
      .then((res) => {
        if (res.data.cached) {
          setIsCached(true);
        } else {
          setIsCached(false);
        }
      })
      .catch(() => {
        setIsCached(false);
      });
  }, [trailerKey]);

  // Handle window resizing to toggle video playback on mobile
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Restart playback and reload video when movie, trailerKey, or isCached changes
  React.useEffect(() => {
    setPlaying(true);
    setVideoError(false);
    if (isCached && videoRef.current && !isMobile) {
      videoRef.current.load();
      videoRef.current.play().catch(() => {});
    }
  }, [movie.id, trailerKey, isCached, isMobile]);

  function togglePlayback() {
    const nextPlaying = !playing;
    if (videoRef.current) {
      if (nextPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
    setPlaying(nextPlaying);
  }

  const backendUrl = currentBackend();
  const videoSrc = trailerKey ? `${backendUrl}/v1/videos/stream/${trailerKey}` : "";

  const heroBackdrop = resolveBackdropUrl(movie);

  return (
    <div className={`trailer-frame ${interactive ? "interactive-trailer" : ""}`} style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#050508" }}>
      {!isTabVisible ? (
        <>
          <img src={heroBackdrop} alt="" onError={handlePosterError} className={interactive ? undefined : "ken-burns-bg"} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 24%", display: "block" }} />
          <div className="trailer-overlay" />
        </>
      ) : trailerKey ? (
        interactive ? (
          /* Interactive cinema player with instant widescreen backdrop + controls and audio toggle */
          <div style={{ position: "relative", width: "100%", height: "100%", background: "#050508" }}>
            <img
              src={heroBackdrop}
              alt=""
              onError={handlePosterError}
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center 24%",
                display: "block",
                opacity: 0.52,
                transform: "scale(1.02)",
                zIndex: 0,
                pointerEvents: "none",
              }}
            />
            <iframe
              key={`interactive-${trailerKey}-${isMuted ? "muted" : "unmuted"}`}
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=1&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`}
              title={`${movie.title} Trailer`}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                display: "block",
                border: "none",
                zIndex: 2,
                pointerEvents: "auto",
              }}
            />
            {isMuted && (
              <button
                type="button"
                className="unmute-trailer-pill"
                onClick={() => setIsMuted(false)}
                style={{
                  position: "absolute",
                  bottom: "14px",
                  right: "14px",
                  zIndex: 10,
                  background: "rgba(9, 10, 16, 0.88)",
                  color: "#fafafa",
                  border: "1px solid rgba(255, 255, 255, 0.24)",
                  borderRadius: "20px",
                  padding: "6px 14px",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                  backdropFilter: "blur(12px)",
                  boxShadow: "0 4px 14px rgba(0, 0, 0, 0.5)",
                }}
                aria-label="Unmute trailer audio"
              >
                <Volume2 size={15} />
                <span>Unmute Audio</span>
              </button>
            )}
          </div>
        ) : isMobile ? (
          /* Mobile: instant widescreen backdrop beneath scaled YouTube iframe embed */
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#050508", pointerEvents: "none" }}>
            <img
              src={heroBackdrop}
              alt=""
              onError={handlePosterError}
              aria-hidden="true"
              className="ken-burns-bg"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center 24%",
                display: "block",
                zIndex: 0,
                pointerEvents: "none",
              }}
            />
            <iframe
              ref={ytIframeRef}
              key={`billboard-mobile-yt-${trailerKey}`}
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&disablekb=1&fs=0&loop=1&playlist=${trailerKey}&enablejsapi=1`}
              title={`${movie.title} Trailer`}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              onLoad={sendYtHandshake}
              style={{
                position: "absolute",
                top: "-12%",
                left: "-12%",
                width: "124%",
                height: "124%",
                display: "block",
                border: "none",
                zIndex: 1,
                opacity: ytReady ? 1 : 0,
                transition: "opacity 0.65s ease",
                pointerEvents: "none",
              }}
            />
            <div className="trailer-overlay" />
          </div>
        ) : (
          /* Desktop: instant widescreen backdrop beneath cached video or YouTube iframe fallback */
          (!isCached || videoError) ? (
            <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#050508", pointerEvents: "none" }}>
              <img
                src={heroBackdrop}
                alt=""
                onError={handlePosterError}
                aria-hidden="true"
                className="ken-burns-bg"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  objectPosition: "center 24%",
                  display: "block",
                  zIndex: 0,
                  pointerEvents: "none",
                }}
              />
              <iframe
                ref={ytIframeRef}
                key={`billboard-yt-${trailerKey}`}
                src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&disablekb=1&fs=0&loop=1&playlist=${trailerKey}&enablejsapi=1`}
                title={`${movie.title} Trailer`}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                onLoad={sendYtHandshake}
                style={{
                  position: "absolute",
                  top: "-12%",
                  left: "-12%",
                  width: "124%",
                  height: "124%",
                  display: "block",
                  border: "none",
                  zIndex: 1,
                  opacity: ytReady ? 1 : 0,
                  transition: "opacity 0.65s ease",
                  pointerEvents: "none",
                }}
              />
              <div className="trailer-overlay" />
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                src={videoSrc}
                autoPlay
                muted={heroMuted}
                loop
                playsInline
                poster={heroBackdrop}
                onPlay={() => onPlaybackChangeRef.current?.(true)}
                onError={() => setVideoError(true)}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" }}
              >
                <track kind="captions" label="No captions available" />
              </video>
              <div className="trailer-overlay" />
            </>
          )
        )
      ) : (
        /* No trailer key — static widescreen backdrop */
        <>
          <img src={heroBackdrop} alt="" onError={handlePosterError} className={interactive ? undefined : "ken-burns-bg"} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 24%", display: "block" }} />
          <div className="trailer-overlay" />
        </>
      )}
      {trailerKey && isCached && !videoError && !isMobile && !interactive && (
        <button className="video-toggle" type="button" onClick={togglePlayback} aria-label={playing ? "Pause trailer" : "Play trailer"}>
          <span className="visually-hidden">{playing ? "Pause trailer" : "Play trailer"}</span>
        </button>
      )}
    </div>
  );
}
