import React, { useEffect, useState } from 'react';
import { X, ExternalLink, RotateCcw, Moon, Plus } from 'lucide-react';
import { EQ_LABELS, EQ_PRESETS } from '../utils/eqPresets';
import { api } from '../utils/api';

export function EqualizerModal({ settings, onUpdateSettings, player, onClose }) {
  const eqBands = settings.eqBands || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  const applyPreset = (name) => {
    onUpdateSettings({
      eqPreset: name,
      eqBands: [...EQ_PRESETS[name]],
    });
  };

  return (
    <div className="jx-modal-backdrop" onClick={onClose}>
      <div className="jx-modal liquid-glass" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800 }}>Equalizer & Audio DSP</h2>
          <button className="jx-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Presets */}
        <div className="jx-chips-row">
          {Object.keys(EQ_PRESETS).map((preset) => (
            <button
              key={preset}
              className={`jx-chip ${settings.eqPreset === preset ? 'active' : ''}`}
              onClick={() => applyPreset(preset)}
            >
              {preset}
            </button>
          ))}
        </div>

        {/* 10-Band EQ Sliders */}
        <div
          className="liquid-card"
          style={{
            padding: '18px 12px',
            display: 'grid',
            gridTemplateColumns: 'repeat(10, 1fr)',
            gap: 8,
            marginBottom: 18,
          }}
        >
          {EQ_LABELS.map((label, idx) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.7rem', color: 'var(--jx-accent)', fontWeight: 700 }}>
                {eqBands[idx] > 0 ? `+${eqBands[idx]}` : eqBands[idx]}
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                value={eqBands[idx]}
                onChange={(e) => {
                  const next = [...eqBands];
                  next[idx] = Number(e.target.value);
                  onUpdateSettings({ eqPreset: 'Custom', eqBands: next });
                }}
                style={{
                  writingMode: 'vertical-lr',
                  direction: 'rtl',
                  height: 120,
                  accentColor: settings.accentColor || '#CCFF00',
                  cursor: 'pointer',
                }}
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--jx-text-muted)' }}>{label}</span>
            </div>
          ))}
        </div>

        {/* Playback Speed & Sleep Timer */}
        <div className="liquid-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700 }}>Playback Speed ({settings.playbackRate || 1}x)</span>
            <button
              className="btn-ghost"
              style={{ padding: '4px 10px', fontSize: '0.76rem' }}
              onClick={() => onUpdateSettings({ playbackRate: 1 })}
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>
          <input
            type="range"
            className="jx-slider"
            min={0.5}
            max={2}
            step={0.05}
            value={settings.playbackRate || 1}
            onChange={(e) => onUpdateSettings({ playbackRate: Number(e.target.value) })}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
            <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Moon size={16} style={{ color: 'var(--jx-accent)' }} /> Sleep Timer
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {[0, 15, 30, 60].map((mins) => (
                <button
                  key={mins}
                  className="jx-chip"
                  style={{ padding: '5px 10px', fontSize: '0.76rem' }}
                  onClick={() => player.setSleepMinutes(mins)}
                >
                  {mins === 0 ? 'Off' : `${mins}m`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MusicDnaModal({ track, onClose }) {
  const [dna, setDna] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!track) return;
    setLoading(true);
    api
      .getDna({
        title: track.title,
        artist: track.artist,
        videoId: track.videoId,
        artistId: track.artists?.[0]?.id,
      })
      .then(setDna)
      .finally(() => setLoading(false));
  }, [track]);

  if (!track) return null;

  return (
    <div className="jx-modal-backdrop" onClick={onClose}>
      <div className="jx-modal liquid-glass" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800 }}>Music DNA</h2>
          <button className="jx-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
          <img
            src={track.thumbnail || '/jx-logo.png'}
            alt={track.title}
            style={{ width: 64, height: 64, borderRadius: 16, objectFit: 'cover' }}
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{track.title}</div>
            <div style={{ color: 'var(--jx-text-muted)', fontSize: '0.88rem' }}>{track.artist}</div>
          </div>
        </div>

        {loading && <p style={{ color: 'var(--jx-text-muted)' }}>Loading track backstory & credits...</p>}
        {!loading && dna && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {dna.songStory && (
              <div className="liquid-card" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 4 }}>
                  WIKIPEDIA STORY • {dna.songStoryTitle}
                </div>
                <p style={{ fontSize: '0.88rem', lineHeight: 1.55 }}>{dna.songStory}</p>
              </div>
            )}
            {dna.artistBio && (
              <div className="liquid-card" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 4 }}>
                  ARTIST BIO
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--jx-text-muted)', lineHeight: 1.55 }}>
                  {dna.artistBio}
                </p>
              </div>
            )}
            {dna.description && (
              <div className="liquid-card" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 4 }}>
                  TRACK NOTES
                </div>
                <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.82rem', color: 'var(--jx-text-muted)' }}>
                  {dna.description}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function AddToPlaylistModal({ track, playlists, onSelect, onCreateAndAdd, onClose }) {
  const [name, setName] = useState('');
  if (!track) return null;

  return (
    <div className="jx-modal-backdrop" onClick={onClose}>
      <div className="jx-modal liquid-glass" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 800 }}>Add to Playlist</h3>
          <button className="jx-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onCreateAndAdd(name.trim(), track);
            onClose();
          }}
          style={{ display: 'flex', gap: 8, marginBottom: 14 }}
        >
          <input
            className="jx-search-input"
            style={{ paddingLeft: 14 }}
            placeholder="New playlist name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn-primary">
            <Plus size={15} />
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {playlists.map((pl) => (
            <button
              key={pl.id}
              className="liquid-card"
              style={{
                padding: '12px 14px',
                color: '#fff',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
              }}
              onClick={() => {
                onSelect(pl.id, track);
                onClose();
              }}
            >
              <span style={{ fontWeight: 700 }}>{pl.name}</span>
              <span style={{ color: 'var(--jx-text-muted)', fontSize: '0.82rem' }}>
                {pl.songs?.length || 0} songs
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AboutModal({ onClose }) {
  const releaseUrl = import.meta.env.VITE_RELEASE_URL || 'https://jx-music-release.vercel.app';
  const links = [
    { title: 'Download APK & EXE', subtitle: 'Official JX Music Releases', url: releaseUrl },
    { title: 'Website', subtitle: 'ajay-codespace.vercel.app', url: 'https://ajay-codespace.vercel.app' },
    { title: 'GitHub', subtitle: 'ajaymanikandanoff/jx-music', url: 'https://github.com/ajaymanikandanoff/jx-music' },
    { title: 'Instagram', subtitle: '@a.jx.y', url: 'https://instagram.com/a.jx.y' },
    { title: 'X (Twitter)', subtitle: '@a_jx_y', url: 'https://x.com/a_jx_y' },
  ];

  return (
    <div className="jx-modal-backdrop" onClick={onClose}>
      <div className="jx-modal liquid-glass" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="jx-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <img
            src="/jx-logo.png"
            alt="JX Music"
            style={{
              width: 88,
              height: 88,
              borderRadius: 24,
              boxShadow: '0 0 32px rgba(204,255,0,0.35)',
              marginBottom: 12,
            }}
          />
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.6rem', fontWeight: 800 }}>
            JX Music
          </h2>
          <div style={{ color: 'var(--jx-accent)', fontWeight: 700, fontSize: '0.92rem' }}>
            Redesigned by AJAY • NEON EDITION WEB
          </div>
          <p style={{ color: 'var(--jx-text-muted)', fontSize: '0.84rem', marginTop: 6 }}>
            Web edition powered by JX Music InnerTube architecture, LRCLIB synced lyrics, and Web Audio 10-band EQ.
          </p>
        </div>

        <div className="liquid-card" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {links.map((l) => (
            <a
              key={l.title}
              href={l.url}
              target="_blank"
              rel="noreferrer"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 14px',
                borderRadius: 14,
                textDecoration: 'none',
                color: '#fff',
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{l.title}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--jx-text-muted)' }}>{l.subtitle}</div>
              </div>
              <ExternalLink size={16} style={{ color: 'var(--jx-accent)' }} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
