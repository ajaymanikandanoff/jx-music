import React, { useEffect, useState } from 'react';
import { Play, Pause, SkipForward, SkipBack, Heart, Sparkles, PlusSquare } from 'lucide-react';
import { api, formatTime } from '../utils/api';

export function MusicFlowView({
  player,
  library,
  onToggleLike,
  onAddToPlaylist,
}) {
  const [flowTracks, setFlowTracks] = useState([]);
  const [lyrics, setLyrics] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getHome('')
      .then((res) => {
        const songs = [];
        for (const sec of res.sections || []) {
          for (const item of sec.items || []) {
            if (item.videoId) songs.push(item);
          }
        }
        if (songs.length) {
          setFlowTracks(songs);
          if (!player.currentTrack) {
            player.playTrack(songs[0], songs);
          }
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const activeTrack = player.currentTrack || flowTracks[0];
  const likedIds = new Set((library.liked || []).map((t) => t.videoId || t.id));
  const isLiked = activeTrack ? likedIds.has(activeTrack.videoId || activeTrack.id) : false;

  useEffect(() => {
    if (!activeTrack) return;
    api
      .getLyrics({
        title: activeTrack.title,
        artist: activeTrack.artist,
        duration: activeTrack.duration,
        videoId: activeTrack.videoId,
      })
      .then((res) => setLyrics(res.synced ? res.lines : []))
      .catch(() => setLyrics([]));
  }, [activeTrack?.id]);

  const currentMs = player.currentTime * 1000;
  let activeIdx = 0;
  for (let i = 0; i < lyrics.length; i++) {
    if (lyrics[i].timeMs <= currentMs + 250) activeIdx = i;
  }
  const currentLine = lyrics[activeIdx]?.text || '';
  const nextLine = lyrics[activeIdx + 1]?.text || '';

  if (loading && !activeTrack) {
    return <p style={{ color: 'var(--jx-text-muted)' }}>Loading Music Flow...</p>;
  }

  if (!activeTrack) {
    return <p style={{ color: 'var(--jx-text-muted)' }}>Play any song to start Music Flow.</p>;
  }

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 28,
        overflow: 'hidden',
        minHeight: 'calc(100vh - 180px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 28,
        border: '1px solid rgba(255,255,255,0.12)',
        background: '#000',
      }}
    >
      <div
        className="jx-backdrop-blur"
        style={{ backgroundImage: `url(${activeTrack.thumbnail || '/jx-logo.png'})` }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0.25) 45%, rgba(0,0,0,0.9) 100%)',
          zIndex: 1,
        }}
      />

      {/* Top Synced Lyrics */}
      <div style={{ position: 'relative', zIndex: 2, minHeight: 92 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Sparkles size={16} style={{ color: 'var(--jx-accent)' }} />
          <span style={{ fontSize: '0.82rem', fontWeight: 800, letterSpacing: '0.08em', color: 'var(--jx-accent)' }}>
            MUSIC FLOW
          </span>
        </div>

        {lyrics.length > 0 && (
          <div style={{ maxWidth: 680 }}>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.25, color: '#fff' }}>
              {currentLine}
            </div>
            {nextLine && (
              <div style={{ fontSize: '1.2rem', fontWeight: 600, color: 'rgba(255,255,255,0.45)', marginTop: 6 }}>
                {nextLine}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Centered Sharp Artwork */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          justifyContent: 'center',
          margin: '18px 0',
        }}
      >
        <div
          onClick={() =>
            player.currentTrack ? player.togglePlay() : player.playTrack(activeTrack, flowTracks)
          }
          style={{
            position: 'relative',
            width: 'min(320px, 72vw)',
            aspectRatio: '1 / 1',
            borderRadius: 24,
            overflow: 'hidden',
            cursor: 'pointer',
            boxShadow: '0 22px 60px rgba(0,0,0,0.75)',
          }}
        >
          <img
            src={activeTrack.thumbnail || '/jx-logo.png'}
            alt={activeTrack.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          {!player.isPlaying && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: 'rgba(0,0,0,0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Play size={58} fill="rgba(255,255,255,0.8)" color="rgba(255,255,255,0.8)" />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Metadata & Flow Controls */}
      <div style={{ position: 'relative', zIndex: 2 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.6rem', fontWeight: 800 }}>
              {activeTrack.title}
            </h2>
            <p style={{ color: 'rgba(255,255,255,0.75)', fontSize: '1rem' }}>
              {activeTrack.artist}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className={`jx-icon-btn ${isLiked ? 'active-tint' : ''}`}
              onClick={() => onToggleLike(activeTrack)}
              title="Like"
            >
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
            </button>
            <button
              className="jx-icon-btn"
              onClick={() => onAddToPlaylist(activeTrack)}
              title="Add to playlist"
            >
              <PlusSquare size={18} />
            </button>
            <button className="jx-icon-btn" onClick={player.playPrev} title="Previous">
              <SkipBack size={18} />
            </button>
            <button className="jx-icon-btn accent" onClick={player.togglePlay} title="Play/Pause">
              {player.isPlaying ? <Pause size={18} fill="#000" /> : <Play size={18} fill="#000" />}
            </button>
            <button className="jx-icon-btn" onClick={player.playNext} title="Next Track">
              <SkipForward size={18} />
            </button>
          </div>
        </div>

        <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--jx-text-muted)' }}>
            {formatTime(player.currentTime)}
          </span>
          <input
            type="range"
            className="jx-slider"
            style={{ flex: 1 }}
            min={0}
            max={player.duration || 100}
            value={Math.min(player.currentTime, player.duration || 100)}
            onChange={(e) => player.seekTo(Number(e.target.value))}
          />
          <span style={{ fontSize: '0.75rem', color: 'var(--jx-text-muted)' }}>
            {formatTime(player.duration)}
          </span>
        </div>
      </div>
    </div>
  );
}
