import React, { useEffect, useState } from 'react';
import { Play, Sparkles, RefreshCw, Download } from 'lucide-react';
import { api } from '../utils/api';
import { MediaCard } from './MediaCard';
import { TrackRow } from './TrackRow';

const DEFAULT_MOODS = [
  'All',
  'Feel good',
  'Romance',
  'Relax',
  'Party',
  'Energize',
  'Focus',
  'Workout',
  'Sad',
];

export function HomeView({
  player,
  library,
  onOpenDetail,
  onOpenFlow,
  onToggleLike,
  onAddToPlaylist,
  onOpenDna,
}) {
  const [selectedMood, setSelectedMood] = useState('All');
  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHome = async (mood) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHome(mood === 'All' ? '' : mood);
      setHomeData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHome(selectedMood);
  }, [selectedMood]);

  const likedIds = new Set((library.liked || []).map((t) => t.videoId || t.id));
  const recentHistory = (library.history || []).slice(0, 4);

  const moodList =
    homeData?.chips?.length > 0 && selectedMood === 'All'
      ? ['All', ...homeData.chips.map((c) => c.text).filter((t) => t !== 'All')]
      : DEFAULT_MOODS;

  return (
    <div>
      {/* Hero Banner / Welcome & Music Flow Entry */}
      <div
        className="liquid-card"
        style={{
          padding: '22px 24px',
          marginBottom: 22,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          background:
            'linear-gradient(125deg, color-mix(in srgb, var(--jx-accent) 18%, transparent) 0%, rgba(16,20,10,0.9) 55%, rgba(0,0,0,0.95) 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img
            src="/jx-logo.png"
            alt="JX Music"
            style={{
              width: 62,
              height: 62,
              borderRadius: 18,
              boxShadow: '0 0 28px color-mix(in srgb, var(--jx-accent) 38%, transparent)',
            }}
          />
          <div>
            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--jx-accent)', letterSpacing: '0.08em' }}>
              JX MUSIC • NEON EDITION
            </div>
            <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.65rem', fontWeight: 800, marginTop: 2 }}>
              Stream Ad-Free Anywhere
            </h1>
            <p style={{ fontSize: '0.86rem', color: 'var(--jx-text-muted)', marginTop: 2 }}>
              Synced lyrics, 10-band Web Audio EQ, Music DNA & vertical Music Flow
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={onOpenFlow}>
            <Sparkles size={16} />
            Open Music Flow
          </button>
          <a
            className="btn-ghost"
            href={import.meta.env.VITE_RELEASE_URL || 'https://jx-music-release.vercel.app'}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: 'none' }}
          >
            <Download size={15} />
            APK & EXE
          </a>
          <button className="btn-ghost" onClick={() => loadHome(selectedMood)}>
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      {/* Mood Chips */}
      <div className="jx-chips-row">
        {moodList.slice(0, 10).map((m) => (
          <button
            key={m}
            className={`jx-chip ${selectedMood === m ? 'active' : ''}`}
            onClick={() => setSelectedMood(m)}
          >
            {m}
          </button>
        ))}
      </div>

      {/* Forgotten Favorites / Jump Back In */}
      {selectedMood === 'All' && recentHistory.length > 0 && (
        <section className="jx-section">
          <div className="jx-section-header">
            <h2 className="jx-section-title">Jump Back In</h2>
            <button
              className="btn-ghost"
              style={{ padding: '6px 14px', fontSize: '0.8rem' }}
              onClick={() => player.playTrack(recentHistory[0], library.history)}
            >
              <Play size={14} /> Play all
            </button>
          </div>
          <div className="liquid-card" style={{ padding: 8 }}>
            {recentHistory.map((track, idx) => (
              <TrackRow
                key={track.videoId || track.id}
                track={track}
                index={idx}
                isCurrent={(player.currentTrack?.videoId || player.currentTrack?.id) === (track.videoId || track.id)}
                isPlaying={player.isPlaying}
                isLiked={likedIds.has(track.videoId || track.id)}
                onPlay={(t) => player.playTrack(t, library.history)}
                onToggleLike={onToggleLike}
                onAddToQueue={player.addToQueue}
                onAddToPlaylist={onAddToPlaylist}
                onOpenDna={onOpenDna}
              />
            ))}
          </div>
        </section>
      )}

      {loading && (
        <div className="jx-grid">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="liquid-card"
              style={{ height: 235, opacity: 0.45, animation: 'pulse 1.5s infinite' }}
            />
          ))}
        </div>
      )}

      {error && !loading && (
        <div className="liquid-card" style={{ padding: 24, textAlign: 'center' }}>
          <p style={{ color: '#ff7b7b', marginBottom: 12 }}>{error}</p>
          <button className="btn-primary" onClick={() => loadHome(selectedMood)}>
            Retry Feed
          </button>
        </div>
      )}

      {!loading &&
        !error &&
        (homeData?.sections || []).map((section, sIdx) => {
          const playableTracks = section.items.filter((i) => i.videoId);
          const isQuickPicks =
            section.title.toLowerCase().includes('quick picks') ||
            (playableTracks.length >= 4 && sIdx === 0 && selectedMood !== 'All');

          return (
            <section key={`${section.title}-${sIdx}`} className="jx-section">
              <div className="jx-section-header">
                <h2 className="jx-section-title">{section.title}</h2>
                {playableTracks.length > 1 && (
                  <button
                    className="btn-ghost"
                    style={{ padding: '6px 14px', fontSize: '0.8rem' }}
                    onClick={() => player.playTrack(playableTracks[0], playableTracks)}
                  >
                    <Play size={14} /> Play all
                  </button>
                )}
              </div>

              {isQuickPicks ? (
                <div className="liquid-card" style={{ padding: 8 }}>
                  {playableTracks.slice(0, 8).map((track, idx) => (
                    <TrackRow
                      key={`${track.id}-${idx}`}
                      track={track}
                      index={idx}
                      isCurrent={
                        (player.currentTrack?.videoId || player.currentTrack?.id) ===
                        (track.videoId || track.id)
                      }
                      isPlaying={player.isPlaying}
                      isLiked={likedIds.has(track.videoId || track.id)}
                      onPlay={(t) => player.playTrack(t, playableTracks)}
                      onToggleLike={onToggleLike}
                      onAddToQueue={player.addToQueue}
                      onAddToPlaylist={onAddToPlaylist}
                      onOpenDna={onOpenDna}
                    />
                  ))}
                </div>
              ) : (
                <div className="jx-grid">
                  {section.items.map((item, idx) => (
                    <MediaCard
                      key={`${item.id}-${idx}`}
                      item={item}
                      isPlayingCurrent={
                        player.isPlaying &&
                        (player.currentTrack?.videoId || player.currentTrack?.id) ===
                          (item.videoId || item.id)
                      }
                      onPlay={(t) => player.playTrack(t, playableTracks.length ? playableTracks : [t])}
                      onOpen={onOpenDetail}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
    </div>
  );
}
