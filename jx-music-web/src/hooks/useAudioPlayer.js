import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { EQ_FREQUENCIES } from '../utils/eqPresets';

let ytApiPromise = null;
function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      resolve(window.YT);
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => reject(new Error('Failed to load YouTube Player API'));
      document.head.appendChild(tag);
    }
    setTimeout(() => {
      if (window.YT?.Player) resolve(window.YT);
    }, 4000);
  });
  return ytApiPromise;
}

export function useAudioPlayer({ settings, onRecordHistory }) {
  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const filtersRef = useRef([]);
  const analyserRef = useRef(null);
  const sourceConnectedRef = useRef(false);

  // YouTube IFrame Player fallback refs (used automatically when cloud server IPs are bot-blocked)
  const ytPlayerRef = useRef(null);
  const ytContainerRef = useRef(null);
  const usingYtRef = useRef(false);
  const preferYtFallbackRef = useRef(false);
  const activeLoadTokenRef = useRef(0);

  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [usingFallbackEngine, setUsingFallbackEngine] = useState(false);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Live refs for async callbacks
  const playNextRef = useRef(() => {});
  const volumeRef = useRef(volume);
  const mutedRef = useRef(muted);
  const playbackRateRef = useRef(settings?.playbackRate || 1.0);
  const currentTrackRef = useRef(currentTrack);
  const onRecordHistoryRef = useRef(onRecordHistory);

  volumeRef.current = volume;
  mutedRef.current = muted;
  playbackRateRef.current = settings?.playbackRate || 1.0;
  currentTrackRef.current = currentTrack;
  onRecordHistoryRef.current = onRecordHistory;

  // Initialize <audio> element once
  if (!audioRef.current && typeof Audio !== 'undefined') {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audioRef.current = audio;
  }

  // Preload YouTube IFrame API script unobtrusively
  useEffect(() => {
    loadYouTubeIframeApi().catch(() => {});
  }, []);

  const stopYtPlayer = useCallback(() => {
    usingYtRef.current = false;
    setUsingFallbackEngine(false);
    const yt = ytPlayerRef.current;
    if (yt && typeof yt.pauseVideo === 'function') {
      try {
        yt.pauseVideo();
      } catch {
        // ignore
      }
    }
  }, []);

  const ensureYtPlayer = useCallback(async (videoId, loadToken) => {
    const YT = await loadYouTubeIframeApi();
    if (activeLoadTokenRef.current !== loadToken) return null;

    if (!ytContainerRef.current) {
      const host = document.createElement('div');
      host.id = 'jx-yt-fallback-host';
      host.style.cssText =
        'position:fixed;bottom:0;right:0;width:2px;height:2px;opacity:0.001;pointer-events:none;overflow:hidden;z-index:-1;';
      const inner = document.createElement('div');
      host.appendChild(inner);
      document.body.appendChild(host);
      ytContainerRef.current = inner;
    }

    if (ytPlayerRef.current && typeof ytPlayerRef.current.loadVideoById === 'function') {
      ytPlayerRef.current.setVolume(mutedRef.current ? 0 : Math.round(volumeRef.current * 100));
      try {
        ytPlayerRef.current.setPlaybackRate(playbackRateRef.current || 1.0);
      } catch {}
      ytPlayerRef.current.loadVideoById(videoId);
      return ytPlayerRef.current;
    }

    return new Promise((resolve) => {
      const player = new YT.Player(ytContainerRef.current, {
        width: '2',
        height: '2',
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            ytPlayerRef.current = e.target;
            e.target.setVolume(mutedRef.current ? 0 : Math.round(volumeRef.current * 100));
            try {
              e.target.setPlaybackRate(playbackRateRef.current || 1.0);
            } catch {}
            e.target.playVideo();
            resolve(e.target);
          },
          onStateChange: (e) => {
            if (!usingYtRef.current) return;
            const state = e.data;
            if (state === YT.PlayerState.PLAYING) {
              setIsLoading(false);
              setIsPlaying(true);
              setError(null);
              const d = e.target.getDuration?.() || 0;
              if (d > 0) setDuration(d);
              if (currentTrackRef.current) onRecordHistoryRef.current?.(currentTrackRef.current);
            } else if (state === YT.PlayerState.PAUSED) {
              setIsLoading(false);
              setIsPlaying(false);
            } else if (state === YT.PlayerState.BUFFERING) {
              setIsLoading(true);
            } else if (state === YT.PlayerState.ENDED) {
              playNextRef.current?.();
            }
          },
          onError: () => {
            if (!usingYtRef.current) return;
            setIsLoading(false);
            setIsPlaying(false);
            setError('Playback unavailable for this track. Try another song.');
          },
        },
      });
      ytPlayerRef.current = player;
    });
  }, []);

  const activateYtFallback = useCallback(
    async (track, loadToken) => {
      if (!track?.videoId) {
        setIsLoading(false);
        setIsPlaying(false);
        setError('Stream unavailable for this track.');
        return;
      }
      try {
        const audio = audioRef.current;
        if (audio) {
          audio.pause();
          audio.removeAttribute('src');
        }
        usingYtRef.current = true;
        setUsingFallbackEngine(true);
        setIsLoading(true);
        setError(null);
        await ensureYtPlayer(track.videoId, loadToken);
      } catch {
        if (activeLoadTokenRef.current === loadToken) {
          setIsLoading(false);
          setIsPlaying(false);
          setError('Stream unavailable for this track. Try another song.');
        }
      }
    },
    [ensureYtPlayer]
  );

  // Poll time & duration while YouTube IFrame fallback is active
  useEffect(() => {
    const id = setInterval(() => {
      if (!usingYtRef.current) return;
      const yt = ytPlayerRef.current;
      if (!yt || typeof yt.getCurrentTime !== 'function') return;
      try {
        const t = yt.getCurrentTime() || 0;
        const d = yt.getDuration() || 0;
        setCurrentTime(t);
        if (d > 0 && Number.isFinite(d)) setDuration(d);
      } catch {
        // ignore
      }
    }, 250);
    return () => clearInterval(id);
  }, []);

  const ensureWebAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      if (!audioCtxRef.current) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        const ctx = new Ctx();
        audioCtxRef.current = ctx;

        const source = ctx.createMediaElementSource(audio);
        sourceConnectedRef.current = true;

        const filters = EQ_FREQUENCIES.map((freq, idx) => {
          const filter = ctx.createBiquadFilter();
          filter.type =
            idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
          filter.frequency.value = freq;
          filter.Q.value = 1.2;
          filter.gain.value = (settings?.eqBands && settings.eqBands[idx]) || 0;
          return filter;
        });

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.82;
        analyserRef.current = analyser;
        filtersRef.current = filters;

        let node = source;
        for (const f of filters) {
          node.connect(f);
          node = f;
        }
        node.connect(analyser);
        analyser.connect(ctx.destination);
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // Fallback: plain <audio> playback without Web Audio DSP
    }
  }, [settings?.eqBands]);

  // Update EQ gains when settings change
  useEffect(() => {
    if (!filtersRef.current.length || !settings?.eqBands) return;
    settings.eqBands.forEach((gain, idx) => {
      if (filtersRef.current[idx]) {
        filtersRef.current[idx].gain.value = gain;
      }
    });
  }, [settings?.eqBands]);

  // Update volume & playbackRate across active engine
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = muted ? 0 : volume;
    const yt = ytPlayerRef.current;
    if (yt && typeof yt.setVolume === 'function') {
      try {
        yt.setVolume(muted ? 0 : Math.round(volume * 100));
      } catch {}
    }
  }, [volume, muted]);

  useEffect(() => {
    const rate = settings?.playbackRate || 1.0;
    const audio = audioRef.current;
    if (audio) audio.playbackRate = rate;
    const yt = ytPlayerRef.current;
    if (yt && typeof yt.setPlaybackRate === 'function') {
      try {
        yt.setPlaybackRate(rate);
      } catch {}
    }
  }, [settings?.playbackRate]);

  // Load and play whenever currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    const loadToken = ++activeLoadTokenRef.current;
    setError(null);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);

    // Update OS MediaSession metadata
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'JX Music',
        artist: currentTrack.artist || 'Unknown Artist',
        album: currentTrack.album?.name || 'JX Music',
        artwork: currentTrack.thumbnail
          ? [{ src: currentTrack.thumbnail, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: '/jx-logo.png', sizes: '512x512', type: 'image/png' }],
      });
    }

    // If direct server streaming previously failed (e.g. cloud datacenter IP block), go straight to YouTube Player fallback
    if (!currentTrack.localUrl && preferYtFallbackRef.current && currentTrack.videoId) {
      activateYtFallback(currentTrack, loadToken);
      return;
    }

    stopYtPlayer();

    const src = currentTrack.localUrl
      ? currentTrack.localUrl
      : api.streamUrl(currentTrack.videoId || currentTrack.id, settings?.audioQuality || 'high');

    audio.src = src;
    audio.playbackRate = settings?.playbackRate || 1.0;
    ensureWebAudio();

    audio
      .play()
      .then(() => {
        if (activeLoadTokenRef.current !== loadToken) return;
        setIsPlaying(true);
        setIsLoading(false);
        onRecordHistoryRef.current?.(currentTrack);
      })
      .catch((err) => {
        if (activeLoadTokenRef.current !== loadToken) return;
        if (err?.name === 'AbortError') return;
        if (!currentTrack.localUrl && currentTrack.videoId) {
          preferYtFallbackRef.current = true;
          activateYtFallback(currentTrack, loadToken);
        } else {
          setIsLoading(false);
          setIsPlaying(false);
        }
      });
  }, [currentTrack?.id, currentTrack?.localUrl, activateYtFallback, stopYtPlayer, ensureWebAudio]);

  const fetchUpNextAndAppend = useCallback(
    async (seedTrack) => {
      if (!seedTrack?.videoId || settings?.autoRadio === false) return [];
      try {
        const res = await api.getUpNext(seedTrack.videoId);
        const existingIds = new Set(queue.map((t) => t.videoId || t.id));
        const fresh = (res.tracks || []).filter((t) => !existingIds.has(t.videoId || t.id));
        if (fresh.length) {
          setQueue((prev) => [...prev, ...fresh.slice(0, 12)]);
        }
        return fresh;
      } catch {
        return [];
      }
    },
    [queue, settings?.autoRadio]
  );

  const playNext = useCallback(async () => {
    if (!queue.length) return;
    if (repeat === 'one') {
      if (usingYtRef.current && ytPlayerRef.current?.seekTo) {
        ytPlayerRef.current.seekTo(0, true);
        ytPlayerRef.current.playVideo();
      } else {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      }
      return;
    }

    if (shuffle && queue.length > 1) {
      let nextIdx = Math.floor(Math.random() * queue.length);
      if (nextIdx === currentIndex) nextIdx = (currentIndex + 1) % queue.length;
      setCurrentIndex(nextIdx);
      return;
    }

    if (currentIndex + 1 < queue.length) {
      setCurrentIndex(currentIndex + 1);
      return;
    }

    if (repeat === 'all') {
      setCurrentIndex(0);
      return;
    }

    // End of queue: try JX Brain / Auto-Radio
    if (currentTrack?.videoId && settings?.autoRadio !== false) {
      const fresh = await fetchUpNextAndAppend(currentTrack);
      if (fresh.length) {
        setCurrentIndex(queue.length);
        return;
      }
    }
    setIsPlaying(false);
  }, [queue, currentIndex, repeat, shuffle, currentTrack, settings?.autoRadio, fetchUpNextAndAppend]);

  playNextRef.current = playNext;

  const playPrev = useCallback(() => {
    if (usingYtRef.current && ytPlayerRef.current?.getCurrentTime) {
      const t = ytPlayerRef.current.getCurrentTime() || 0;
      if (t > 4) {
        ytPlayerRef.current.seekTo(0, true);
        return;
      }
    } else {
      const audio = audioRef.current;
      if (audio && audio.currentTime > 4) {
        audio.currentTime = 0;
        return;
      }
    }
    if (!queue.length) return;
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else if (repeat === 'all') {
      setCurrentIndex(queue.length - 1);
    } else if (usingYtRef.current && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(0, true);
    } else if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
  }, [queue, currentIndex, repeat]);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    if (usingYtRef.current && ytPlayerRef.current) {
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo?.();
        setIsPlaying(false);
      } else {
        ytPlayerRef.current.playVideo?.();
        setIsPlaying(true);
      }
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    ensureWebAudio();
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, isPlaying, ensureWebAudio]);

  const seekTo = useCallback((seconds) => {
    const clamped = Math.max(0, seconds);
    if (usingYtRef.current && ytPlayerRef.current?.seekTo) {
      ytPlayerRef.current.seekTo(clamped, true);
      setCurrentTime(clamped);
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    const bounded = Math.min(clamped, audio.duration || clamped);
    audio.currentTime = bounded;
    setCurrentTime(bounded);
  }, []);

  // Wire audio events & MediaSession controls
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      if (!usingYtRef.current) setCurrentTime(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (usingYtRef.current) return;
      if (audio.duration && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
      setIsLoading(false);
    };
    const onCanPlay = () => {
      if (!usingYtRef.current) setIsLoading(false);
    };
    const onWaiting = () => {
      if (!usingYtRef.current) setIsLoading(true);
    };
    const onPlaying = () => {
      if (!usingYtRef.current) {
        setIsLoading(false);
        setIsPlaying(true);
      }
    };
    const onPause = () => {
      if (!usingYtRef.current) setIsPlaying(false);
    };
    const onEnded = () => {
      if (!usingYtRef.current) playNext();
    };
    const onError = () => {
      if (usingYtRef.current) return;
      const track = currentTrackRef.current;
      if (track && !track.localUrl && track.videoId) {
        preferYtFallbackRef.current = true;
        activateYtFallback(track, activeLoadTokenRef.current);
      } else {
        setIsLoading(false);
        setIsPlaying(false);
        setError('Stream unavailable for this track. Skipping or try another song.');
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', togglePlay);
        navigator.mediaSession.setActionHandler('pause', togglePlay);
        navigator.mediaSession.setActionHandler('nexttrack', playNext);
        navigator.mediaSession.setActionHandler('previoustrack', playPrev);
      } catch {
        // ignore unsupported handlers
      }
    }

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [playNext, playPrev, togglePlay, activateYtFallback]);

  // Sleep timer countdown
  useEffect(() => {
    if (!sleepTimerEndsAt) {
      setSleepRemainingSec(0);
      return;
    }
    const id = setInterval(() => {
      const rem = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        if (usingYtRef.current) ytPlayerRef.current?.pauseVideo?.();
        else audioRef.current?.pause();
        setIsPlaying(false);
        setSleepTimerEndsAt(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepTimerEndsAt]);

  const playTrack = useCallback(
    (track, list = null) => {
      if (!track) return;
      if (Array.isArray(list) && list.length > 1) {
        const idx = list.findIndex((t) => (t.videoId || t.id) === (track.videoId || track.id));
        setQueue(list);
        setCurrentIndex(idx >= 0 ? idx : 0);
      } else {
        setQueue([track]);
        setCurrentIndex(0);
        // Pre-populate JX Brain radio queue in background
        if (track.videoId && settings?.autoRadio !== false) {
          api
            .getUpNext(track.videoId)
            .then((res) => {
              const extras = (res.tracks || []).slice(0, 12);
              if (extras.length) {
                setQueue((prev) => {
                  if (prev.length === 1 && (prev[0].videoId || prev[0].id) === (track.videoId || track.id)) {
                    return [prev[0], ...extras];
                  }
                  return prev;
                });
              }
            })
            .catch(() => {});
        }
      }
    },
    [settings?.autoRadio]
  );

  const addToQueue = useCallback((track) => {
    if (!track) return;
    setQueue((prev) => {
      if (!prev.length) {
        setCurrentIndex(0);
        return [track];
      }
      if (prev.some((t) => (t.videoId || t.id) === (track.videoId || track.id))) {
        return prev;
      }
      return [...prev, track];
    });
  }, []);

  const removeFromQueue = useCallback(
    (index) => {
      setQueue((prev) => {
        const next = prev.filter((_, i) => i !== index);
        if (index < currentIndex) {
          setCurrentIndex((ci) => Math.max(0, ci - 1));
        } else if (index === currentIndex) {
          if (!next.length) setCurrentIndex(-1);
          else if (currentIndex >= next.length) setCurrentIndex(next.length - 1);
        }
        return next;
      });
    },
    [currentIndex]
  );

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }, []);

  return {
    queue,
    setQueue,
    currentIndex,
    setCurrentIndex,
    currentTrack,
    isPlaying,
    isLoading,
    error,
    currentTime,
    duration,
    volume,
    setVolume,
    muted,
    setMuted,
    shuffle,
    setShuffle,
    repeat,
    cycleRepeat,
    playTrack,
    addToQueue,
    removeFromQueue,
    togglePlay,
    playNext,
    playPrev,
    seekTo,
    analyser: analyserRef.current,
    usingFallbackEngine,
    sleepTimerEndsAt,
    sleepRemainingSec,
    setSleepMinutes: (mins) =>
      setSleepTimerEndsAt(mins > 0 ? Date.now() + mins * 60 * 1000 : null),
  };
}
