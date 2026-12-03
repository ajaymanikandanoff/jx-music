import React, { useEffect, useState, useRef } from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Mic2,
  ListMusic,
  Dna,
  Sliders,
  Download,
  Trash2,
  Loader2,
} from 'lucide-react';
import { api, formatTime } from '../utils/api';

export function NowPlayingOverlay({
  player,
  settings,
  isLiked,
  onToggleLike,
  onClose,
  onOpenEq,
}) {
  const track = player.currentTrack;
  const [rightTab, setRightTab] = useState('lyrics'); // 'lyrics' | 'queue' | 'dna'
  const [lyricsData, setLyricsData] = useState({ loading: false, synced: false, lines: [], plain: '' });
  const [dnaData, setDnaData] = useState({ loading: false, data: null });
  const canvasRef = useRef(null);
  const activeLineRef = useRef(null);
  const lyricsScrollRef = useRef(null);

  // Fetch Lyrics on track change
  useEffect(() => {
    if (!track) return;
    setLyricsData({ loading: true, synced: false, lines: [], plain: '' });
    api
      .getLyrics({
        title: track.title,
        artist: track.artist,
        album: track.album?.name,
        duration: track.duration,
        videoId: track.videoId,
      })
      .then((res) => setLyricsData({ loading: false, ...res }))
      .catch(() => setLyricsData({ loading: false, synced: false, lines: [], plain: '' }));
  }, [track?.id]);

  // Fetch Music DNA when DNA tab opened or track changes
  useEffect(() => {
    if (!track || rightTab !== 'dna') return;
    setDnaData({ loading: true, data: null });
    api
      .getDna({
        title: track.title,
        artist: track.artist,
        videoId: track.videoId,
        artistId: track.artists?.[0]?.id,
      })
      .then((data) => setDnaData({ loading: false, data }))
      .catch(() => setDnaData({ loading: false, data: null }));
  }, [track?.id, rightTab]);

  // Live Neon Audio Spectrum Visualizer (with smooth ambient wave during cloud fallback)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const bufferLen = player.analyser?.frequencyBinCount || 64;
    const dataArray = new Uint8Array(bufferLen);
    let rafId;
    let phase = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const useDirectAnalyser = player.analyser && !player.usingFallbackEngine;
      if (useDirectAnalyser) {
        player.analyser.getByteFrequencyData(dataArray);
      } else if (player.isPlaying) {
        phase += 0.08;
      }

      const bars = 36;
      const barWidth = canvas.width / bars;
      for (let i = 0; i < bars; i++) {
        let val = 10;
        if (useDirectAnalyser) {
          val = dataArray[i] || 0;
        } else if (player.isPlaying) {
          const wave = Math.sin(phase + i * 0.45) * 0.5 + 0.5;
          const wave2 = Math.cos(phase * 1.4 - i * 0.3) * 0.5 + 0.5;
          val = Math.round(40 + wave * wave2 * 185);
        }
        const height = Math.max(4, (val / 255) * canvas.height);
        const x = i * barWidth;
        const y = canvas.height - height;
        ctx.fillStyle = settings?.accentColor || '#CCFF00';
        ctx.globalAlpha = 0.28 + (val / 255) * 0.72;
        ctx.beginPath();
        ctx.roundRect(x + 2, y, Math.max(3, barWidth - 4), height, 4);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [player.analyser, player.usingFallbackEngine, settings?.accentColor, player.isPlaying]);

  // Active synced lyric index
  const currentMs = player.currentTime * 1000;
  let activeLyricIdx = -1;
  if (lyricsData.synced && lyricsData.lines?.length) {
    for (let i = 0; i < lyricsData.lines.length; i++) {
      if (lyricsData.lines[i].timeMs <= currentMs + 250) {
        activeLyricIdx = i;
      } else {
        break;
      }
    }
  }

  useEffect(() => {
    const container = lyricsScrollRef.current;
    const el = activeLineRef.current;
    if (container && el && rightTab === 'lyrics') {
      const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    }
  }, [activeLyricIdx, rightTab]);

  if (!track) return null;

  const isAppleGlass = settings?.playerStyle !== 'neon-material';

  return (
    <div className="jx-player-overlay">
      <div
        className="jx-backdrop-blur"
        style={{ backgroundImage: `url(${track.thumbnail || '/jx-logo.png'})` }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: isAppleGlass
            ? 'linear-gradient(180deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.78) 100%)'
            : 'linear-gradient(180deg, rgba(9,12,1,0.75) 0%, rgba(0,0,0,0.92) 100%)',
          zIndex: 1,
        }}
      />

      {/* Top Header */}
      <div
        style={{
          position: 'relative',
          zIndex: 5,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
        }}
      >
        <button className="jx-icon-btn" onClick={onClose} title="Minimize">
          <ChevronDown size={20} />
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--jx-accent)', letterSpacing: '0.1em' }}>
            NOW PLAYING • JX MUSIC
          </div>
          <div style={{ fontSize: '0.82rem', color: 'var(--jx-text-muted)' }}>
            {track.album?.name || 'YouTube Music Stream'}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="jx-icon-btn" onClick={onOpenEq} title="Equalizer & DSP">
            <Sliders size={17} />
          </button>
          {track.videoId && (
            <a
              href={api.downloadUrl(track.videoId, track.title)}
              className="jx-icon-btn"
              style={{ textDecoration: 'none' }}
              title="Download"
            >
              <Download size={17} />
            </a>
          )}
        </div>
      </div>

      {/* Main Split Content */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 28,
          padding: '6px 32px 20px',
          overflowY: 'auto',
          alignItems: 'center',
          alignContent: 'safe center',
          maxWidth: 1280,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {/* Left: Artwork + Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 'min(330px, 38vh, 78vw)',
              aspectRatio: '1 / 1',
              borderRadius: 26,
              overflow: 'hidden',
              boxShadow: '0 24px 70px rgba(0,0,0,0.72)',
              border: '1px solid rgba(255,255,255,0.14)',
            }}
          >
            <img
              src={track.thumbnail || '/jx-logo.png'}
              alt={track.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </div>

          <canvas ref={canvasRef} width={340} height={36} style={{ width: 'min(340px, 80vw)', height: 36 }} />

          <div style={{ width: 'min(380px, 88vw)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <h2 className="truncate" style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.45rem', fontWeight: 800 }}>
                {track.title}
              </h2>
              <div className="truncate" style={{ color: 'var(--jx-text-muted)', fontSize: '0.96rem', marginTop: 2 }}>
                {track.artist || 'Unknown Artist'}
              </div>
            </div>
            <button
              className={`jx-icon-btn ${isLiked ? 'active-tint' : ''}`}
              onClick={() => onToggleLike(track)}
            >
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
            </button>
          </div>

          {player.error && (
            <div style={{ fontSize: '0.82rem', color: '#ff8b8b' }}>{player.error}</div>
          )}

          {/* Seekbar */}
          <div style={{ width: 'min(380px, 88vw)' }}>
            <input
              type="range"
              className="jx-slider"
              style={{ width: '100%' }}
              min={0}
              max={player.duration || 100}
              value={Math.min(player.currentTime, player.duration || 100)}
              onChange={(e) => player.seekTo(Number(e.target.value))}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--jx-text-muted)', marginTop: 6 }}>
              <span>{formatTime(player.currentTime)}</span>
              <span>{formatTime(player.duration)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <button
              className={`jx-icon-btn ${player.shuffle ? 'active-tint' : ''}`}
              onClick={() => player.setShuffle((s) => !s)}
              title="Shuffle"
            >
              <Shuffle size={17} />
            </button>
            <button className="jx-icon-btn" style={{ width: 46, height: 46 }} onClick={player.playPrev}>
              <SkipBack size={21} />
            </button>
            <button
              className="jx-icon-btn accent"
              style={{ width: 64, height: 64 }}
              onClick={player.togglePlay}
            >
              {player.isLoading ? (
                <Loader2 size={26} />
              ) : player.isPlaying ? (
                <Pause size={28} fill="#000" />
              ) : (
                <Play size={28} fill="#000" />
              )}
            </button>
            <button className="jx-icon-btn" style={{ width: 46, height: 46 }} onClick={player.playNext}>
              <SkipForward size={21} />
            </button>
            <button
              className={`jx-icon-btn ${player.repeat !== 'off' ? 'active-tint' : ''}`}
              onClick={player.cycleRepeat}
              title={`Repeat: ${player.repeat}`}
            >
              {player.repeat === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
            </button>
          </div>
        </div>

        {/* Right: Lyrics / Queue / Music DNA Glass Panel */}
        <div
          className="liquid-glass"
          style={{
            borderRadius: 28,
            padding: 20,
            height: 'min(520px, calc(100vh - 116px))',
            minHeight: 300,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexShrink: 0 }}>
            {[
              { id: 'lyrics', label: 'Lyrics', icon: Mic2 },
              { id: 'queue', label: `Up Next (${player.queue.length})`, icon: ListMusic },
              { id: 'dna', label: 'Music DNA', icon: Dna },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  className={`jx-chip ${rightTab === t.id ? 'active' : ''}`}
                  onClick={() => setRightTab(t.id)}
                >
                  <Icon size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div
            ref={lyricsScrollRef}
            style={{ position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 6 }}
          >
            {rightTab === 'lyrics' && (
              <div>
                {lyricsData.loading && <p style={{ color: 'var(--jx-text-muted)' }}>Fetching synced lyrics...</p>}
                {!lyricsData.loading && lyricsData.synced && lyricsData.lines.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '16px 4px' }}>
                    {lyricsData.lines.map((line, idx) => {
                      const isActive = idx === activeLyricIdx;
                      return (
                        <div
                          key={`${line.timeMs}-${idx}`}
                          ref={isActive ? activeLineRef : null}
                          onClick={() => player.seekTo(line.timeMs / 1000)}
                          style={{
                            fontSize: isActive ? '1.38rem' : '1.08rem',
                            fontWeight: isActive ? 800 : 600,
                            color: isActive ? 'var(--jx-accent)' : 'rgba(255,255,255,0.45)',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            lineHeight: 1.4,
                          }}
                        >
                          {line.text}
                        </div>
                      );
                    })}
                    {lyricsData.source && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--jx-text-dim)', marginTop: 12 }}>
                        Source: {lyricsData.source} • Tap any line to seek
                      </div>
                    )}
                  </div>
                )}

                {!lyricsData.loading && !lyricsData.synced && lyricsData.plain && (
                  <pre
                    style={{
                      whiteSpace: 'pre-wrap',
                      fontFamily: 'inherit',
                      lineHeight: 1.7,
                      fontSize: '1rem',
                      color: 'rgba(255,255,255,0.86)',
                    }}
                  >
                    {lyricsData.plain}
                  </pre>
                )}

                {!lyricsData.loading && !lyricsData.synced && !lyricsData.plain && (
                  <p style={{ color: 'var(--jx-text-muted)', paddingTop: 24 }}>
                    No lyrics found for this track.
                  </p>
                )}
              </div>
            )}

            {rightTab === 'queue' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {player.queue.map((qItem, idx) => {
                  const isCurr = idx === player.currentIndex;
                  return (
                    <div
                      key={`${qItem.id}-${idx}`}
                      className={`jx-track-row ${isCurr ? 'playing' : ''}`}
                      style={{ gridTemplateColumns: '42px 1fr auto' }}
                      onClick={() => player.setCurrentIndex(idx)}
                    >
                      <img
                        src={qItem.thumbnail || '/jx-logo.png'}
                        alt={qItem.title}
                        style={{ width: 42, height: 42, borderRadius: 10, objectFit: 'cover' }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="truncate" style={{ fontWeight: 700, color: isCurr ? 'var(--jx-accent)' : '#fff' }}>
                          {qItem.title}
                        </div>
                        <div className="truncate" style={{ fontSize: '0.78rem', color: 'var(--jx-text-muted)' }}>
                          {qItem.artist}
                        </div>
                      </div>
                      <button
                        className="jx-icon-btn"
                        style={{ width: 30, height: 30 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          player.removeFromQueue(idx);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {rightTab === 'dna' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {dnaData.loading && <p style={{ color: 'var(--jx-text-muted)' }}>Decoding Music DNA...</p>}
                {!dnaData.loading && dnaData.data && (
                  <>
                    {dnaData.data.songStory && (
                      <div className="liquid-card" style={{ padding: 16 }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 6 }}>
                          TRACK STORY • {dnaData.data.songStoryTitle}
                        </div>
                        <p style={{ fontSize: '0.9rem', lineHeight: 1.6, color: 'rgba(255,255,255,0.88)' }}>
                          {dnaData.data.songStory}
                        </p>
                      </div>
                    )}
                    {dnaData.data.artistBio && (
                      <div className="liquid-card" style={{ padding: 16 }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 6 }}>
                          ARTIST BIO {dnaData.data.artistListeners ? `• ${dnaData.data.artistListeners}` : ''}
                        </div>
                        <p style={{ fontSize: '0.88rem', lineHeight: 1.6, color: 'var(--jx-text-muted)' }}>
                          {dnaData.data.artistBio}
                        </p>
                      </div>
                    )}
                    {dnaData.data.description && (
                      <div className="liquid-card" style={{ padding: 16 }}>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: 'var(--jx-accent)', marginBottom: 6 }}>
                          CREDITS & NOTES
                        </div>
                        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.84rem', color: 'var(--jx-text-muted)', lineHeight: 1.5 }}>
                          {dnaData.data.description}
                        </pre>
                      </div>
                    )}
                    {!dnaData.data.songStory && !dnaData.data.artistBio && !dnaData.data.description && (
                      <p style={{ color: 'var(--jx-text-muted)' }}>
                        No extra Music DNA metadata available for this track yet.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
