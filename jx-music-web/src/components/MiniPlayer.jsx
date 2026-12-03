import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Maximize2,
  Volume2,
  VolumeX,
  ListMusic,
  Loader2,
} from 'lucide-react';
import { formatTime } from '../utils/api';

export function MiniPlayer({
  player,
  isLiked,
  onToggleLike,
  onExpand,
}) {
  const track = player.currentTrack;
  if (!track) return null;

  return (
    <div className="jx-mini-player liquid-glass" onClick={onExpand} style={{ cursor: 'pointer' }}>
      {/* Track Info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
        <img
          src={track.thumbnail || '/jx-logo.png'}
          alt={track.title}
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            objectFit: 'cover',
            boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
          }}
          onError={(e) => {
            e.currentTarget.src = '/jx-logo.png';
          }}
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="truncate" style={{ fontWeight: 700, fontSize: '0.93rem' }}>
            {track.title}
          </div>
          <div className="truncate" style={{ fontSize: '0.78rem', color: 'var(--jx-text-muted)' }}>
            {track.artist || 'Unknown Artist'}
          </div>
        </div>
        <button
          className={`jx-icon-btn ${isLiked ? 'active-tint' : ''}`}
          style={{ width: 34, height: 34 }}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(track);
          }}
          title="Like"
        >
          <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Center Transport & Progress */}
      <div
        className="jx-mini-center"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="jx-icon-btn" style={{ width: 34, height: 34 }} onClick={player.playPrev}>
            <SkipBack size={16} />
          </button>
          <button className="jx-icon-btn accent" onClick={player.togglePlay}>
            {player.isLoading ? (
              <Loader2 size={18} className="spin" />
            ) : player.isPlaying ? (
              <Pause size={18} fill="#000" />
            ) : (
              <Play size={18} fill="#000" />
            )}
          </button>
          <button className="jx-icon-btn" style={{ width: 34, height: 34 }} onClick={player.playNext}>
            <SkipForward size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', maxWidth: 420 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--jx-text-dim)', minWidth: 32 }}>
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
          <span style={{ fontSize: '0.7rem', color: 'var(--jx-text-dim)', minWidth: 32, textAlign: 'right' }}>
            {formatTime(player.duration)}
          </span>
        </div>
      </div>

      {/* Right Volume & Expand */}
      <div
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="jx-mini-extra" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="jx-icon-btn"
            style={{ width: 34, height: 34 }}
            onClick={() => player.setMuted((m) => !m)}
          >
            {player.muted || player.volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            className="jx-slider"
            style={{ width: 84 }}
            min={0}
            max={1}
            step={0.02}
            value={player.muted ? 0 : player.volume}
            onChange={(e) => {
              player.setMuted(false);
              player.setVolume(Number(e.target.value));
            }}
          />
        </div>

        <button className="jx-icon-btn" style={{ width: 34, height: 34 }} onClick={onExpand} title="Expand Player">
          <ListMusic size={15} />
        </button>
        <button className="jx-icon-btn" style={{ width: 34, height: 34 }} onClick={onExpand} title="Full Screen">
          <Maximize2 size={15} />
        </button>
      </div>
    </div>
  );
}
