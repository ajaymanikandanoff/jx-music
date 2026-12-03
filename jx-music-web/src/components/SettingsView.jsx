import React from 'react';
import { Palette, Volume2, Radio, Sparkles } from 'lucide-react';

const ACCENTS = ['#CCFF00', '#00FFA3', '#38BDF8', '#FF4D6D', '#A855F7', '#FACC15'];

export function SettingsView({ settings, onUpdateSettings }) {
  return (
    <div style={{ maxWidth: 740 }}>
      <h1 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', fontWeight: 800, marginBottom: 20 }}>
        Settings
      </h1>

      {/* Audio Quality & Playback */}
      <div className="liquid-card" style={{ padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Volume2 size={18} style={{ color: 'var(--jx-accent)' }} />
          <h3 style={{ fontWeight: 700 }}>Streaming Audio Quality</h3>
        </div>
        <div className="jx-chips-row" style={{ marginBottom: 0 }}>
          {[
            { id: 'high', label: 'High (Best Bitrate)' },
            { id: 'medium', label: 'Medium (128 kbps)' },
            { id: 'low', label: 'Data Saver' },
          ].map((q) => (
            <button
              key={q.id}
              className={`jx-chip ${settings.audioQuality === q.id ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ audioQuality: q.id })}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      {/* JX Brain / Auto-Radio */}
      <div
        className="liquid-card"
        style={{
          padding: 20,
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Radio size={20} style={{ color: 'var(--jx-accent)' }} />
          <div>
            <div style={{ fontWeight: 700 }}>Auto-Radio (JX Brain)</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--jx-text-muted)' }}>
              Automatically queue similar tracks when a song finishes
            </div>
          </div>
        </div>
        <button
          className={settings.autoRadio !== false ? 'btn-primary' : 'btn-ghost'}
          onClick={() => onUpdateSettings({ autoRadio: settings.autoRadio === false })}
        >
          {settings.autoRadio !== false ? 'Enabled' : 'Disabled'}
        </button>
      </div>

      {/* Player Style */}
      <div className="liquid-card" style={{ padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Sparkles size={18} style={{ color: 'var(--jx-accent)' }} />
          <h3 style={{ fontWeight: 700 }}>Now Playing Visual Style</h3>
        </div>
        <div className="jx-chips-row" style={{ marginBottom: 0 }}>
          {[
            { id: 'apple-glass', label: 'Apple Liquid Glass' },
            { id: 'neon-material', label: 'JX Neon Dark' },
          ].map((st) => (
            <button
              key={st.id}
              className={`jx-chip ${(settings.playerStyle || 'apple-glass') === st.id ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ playerStyle: st.id })}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Neon Accent Color */}
      <div className="liquid-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <Palette size={18} style={{ color: 'var(--jx-accent)' }} />
          <h3 style={{ fontWeight: 700 }}>Neon Accent Color</h3>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {ACCENTS.map((hex) => (
            <button
              key={hex}
              onClick={() => onUpdateSettings({ accentColor: hex })}
              style={{
                width: 38,
                height: 38,
                borderRadius: 999,
                background: hex,
                border:
                  (settings.accentColor || '#CCFF00') === hex
                    ? '3px solid #fff'
                    : '2px solid rgba(255,255,255,0.2)',
                cursor: 'pointer',
                boxShadow: (settings.accentColor || '#CCFF00') === hex ? `0 0 18px ${hex}` : 'none',
              }}
              title={hex}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
