import React from "react";
import { Volume2 } from "lucide-react";
import { checkVideoCacheStatus, currentBackend, fetchTmdbTrailer } from "../api";
import { resolveBackdropUrl } from "../cinemaMeta";
import { handlePosterError } from "../movieHelpers";
import { KNOWN_TRAILERS } from "../trailers";
import type { Movie } from "../types";
import { cn } from "../lib/utils";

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
    <div className={cn("trailer-frame relative h-full w-full overflow-hidden bg-[#050508]", interactive && "interactive-trailer")}>
      {!isTabVisible ? (
        <>
          <img
            src={heroBackdrop}
            alt=""
            onError={handlePosterError}
            className={cn("block h-full w-full object-cover object-[center_24%]", !interactive && "ken-burns-bg")}
          />
          <div className="trailer-overlay" />
        </>
      ) : trailerKey ? (
        interactive ? (
          /* Interactive cinema player with instant widescreen backdrop + controls and audio toggle */
          <div className="relative h-full w-full bg-[#050508]">
            <img
              src={heroBackdrop}
              alt=""
              onError={handlePosterError}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 block h-full w-full scale-[1.02] object-cover object-[center_24%] opacity-[0.52]"
            />
            <iframe
              key={`interactive-${trailerKey}-${isMuted ? "muted" : "unmuted"}`}
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=1&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`}
              title={`${movie.title} Trailer`}
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="pointer-events-auto absolute top-0 left-0 z-[2] block h-full w-full border-0"
            />
            {isMuted && (
              <button
                type="button"
                className="unmute-trailer-pill absolute right-3.5 bottom-3.5 z-10 flex cursor-pointer items-center gap-1.5 rounded-[20px] border border-white/25 bg-[rgba(9,10,16,0.88)] px-3.5 py-1.5 text-[0.8rem] font-bold text-zinc-50 shadow-[0_4px_14px_rgba(0,0,0,0.5)] backdrop-blur-md"
                onClick={() => setIsMuted(false)}
                aria-label="Unmute trailer audio"
              >
                <Volume2 size={15} />
                <span>Unmute Audio</span>
              </button>
            )}
          </div>
        ) : isMobile ? (
          /* Mobile: instant widescreen backdrop beneath scaled YouTube iframe embed */
          <div className="pointer-events-none relative h-full w-full overflow-hidden bg-[#050508]">
            <img
              src={heroBackdrop}
              alt=""
              onError={handlePosterError}
              aria-hidden="true"
              className="ken-burns-bg pointer-events-none absolute inset-0 z-0 block h-full w-full object-cover object-[center_24%]"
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
              className={cn(
                "pointer-events-none absolute -top-[12%] -left-[12%] z-[1] block h-[124%] w-[124%] border-0 transition-opacity duration-[650ms] ease-in-out",
                ytReady ? "opacity-100" : "opacity-0",
              )}
            />
            <div className="trailer-overlay" />
          </div>
        ) : (
          /* Desktop: instant widescreen backdrop beneath cached video or YouTube iframe fallback */
          (!isCached || videoError) ? (
            <div className="pointer-events-none relative h-full w-full overflow-hidden bg-[#050508]">
              <img
                src={heroBackdrop}
                alt=""
                onError={handlePosterError}
                aria-hidden="true"
                className="ken-burns-bg pointer-events-none absolute inset-0 z-0 block h-full w-full object-cover object-[center_24%]"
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
                className={cn(
                  "pointer-events-none absolute -top-[12%] -left-[12%] z-[1] block h-[124%] w-[124%] border-0 transition-opacity duration-[650ms] ease-in-out",
                  ytReady ? "opacity-100" : "opacity-0",
                )}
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
                className="pointer-events-none block h-full w-full object-cover"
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
          <img
            src={heroBackdrop}
            alt=""
            onError={handlePosterError}
            className={cn("block h-full w-full object-cover object-[center_24%]", !interactive && "ken-burns-bg")}
          />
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
