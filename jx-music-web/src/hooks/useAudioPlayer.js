import { useEffect, useRef, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { EQ_FREQUENCIES } from '../utils/eqPresets';

export function useAudioPlayer({ settings, onRecordHistory }) {
  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const filtersRef = useRef([]);
  const analyserRef = useRef(null);
  const sourceConnectedRef = useRef(false);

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

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Initialize <audio> element once
  if (!audioRef.current) {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audioRef.current = audio;
  }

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

  // Update volume & playbackRate
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = settings?.playbackRate || 1.0;
  }, [settings?.playbackRate]);

  // Load and play whenever currentTrack changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    setError(null);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(currentTrack.duration || 0);

    const src = currentTrack.localUrl
      ? currentTrack.localUrl
      : api.streamUrl(currentTrack.videoId || currentTrack.id, settings?.audioQuality || 'high');

    audio.src = src;
    audio.playbackRate = settings?.playbackRate || 1.0;
    ensureWebAudio();

    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsLoading(false);
        onRecordHistory?.(currentTrack);
      })
      .catch((err) => {
        // Ignore abort errors from rapid track switching
        if (err?.name !== 'AbortError') {
          setIsLoading(false);
          setIsPlaying(false);
        }
      });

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
  }, [currentTrack?.id, currentTrack?.localUrl]);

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
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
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

  const playPrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    if (!queue.length) return;
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    } else if (repeat === 'all') {
      setCurrentIndex(queue.length - 1);
    } else if (audio) {
      audio.currentTime = 0;
    }
  }, [queue, currentIndex, repeat]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    ensureWebAudio();
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, ensureWebAudio]);

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  // Wire audio events & MediaSession controls
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMetadata = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
      setIsLoading(false);
    };
    const onCanPlay = () => setIsLoading(false);
    const onWaiting = () => setIsLoading(true);
    const onPlaying = () => {
      setIsLoading(false);
      setIsPlaying(true);
    };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      playNext();
    };
    const onError = () => {
      setIsLoading(false);
      setIsPlaying(false);
      setError('Stream unavailable for this track. Skipping or try another song.');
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
  }, [playNext, playPrev, togglePlay]);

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
        audioRef.current?.pause();
        setIsPlaying(false);
        setSleepTimerEndsAt(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepTimerEndsAt]);

  const playTrack = useCallback((track, list = null) => {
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
  }, [settings?.autoRadio]);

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
    sleepTimerEndsAt,
    sleepRemainingSec,
    setSleepMinutes: (mins) =>
      setSleepTimerEndsAt(mins > 0 ? Date.now() + mins * 60 * 1000 : null),
  };
}
