import React from 'react';
import {
  Home,
  Compass,
  Search,
  Library,
  Sparkles,
  Sliders,
  Settings,
  Info,
  Heart,
  ListMusic,
  Download,
} from 'lucide-react';

export function Sidebar({
  activeTab,
  onNavigate,
  playlists = [],
  likedCount = 0,
  onOpenPlaylist,
  onOpenEq,
  onOpenAbout,
}) {
  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Charts & Explore', icon: Compass },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'flow', label: 'Music Flow', icon: Sparkles },
    { id: 'library', label: 'Library', icon: Library },
  ];

  return (
    <>
      <aside className="jx-sidebar">
        <div className="jx-brand" onClick={() => onNavigate('home')}>
          <img src="/jx-logo.png" alt="JX Music" />
          <div>
            <div className="jx-brand-title">
              JX Music
              <span className="jx-neon-badge">NEON</span>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--jx-text-dim)' }}>
              Redesigned by AJAY
            </div>
          </div>
        </div>

        <nav className="jx-nav-group">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`jx-nav-btn ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onNavigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="jx-sidebar-section-title">Your Collection</div>
        <div className="jx-nav-group">
          <button
            className={`jx-nav-btn ${activeTab === 'liked' ? 'active' : ''}`}
            onClick={() => onNavigate('liked')}
          >
            <Heart size={17} />
            <span className="truncate">Liked Songs ({likedCount})</span>
          </button>
          {playlists.slice(0, 6).map((pl) => (
            <button
              key={pl.id}
              className="jx-nav-btn"
              onClick={() => onOpenPlaylist(pl)}
            >
              <ListMusic size={17} />
              <span className="truncate">{pl.name}</span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          <button className="jx-nav-btn" onClick={onOpenEq}>
            <Sliders size={18} />
            <span>Equalizer & DSP</span>
          </button>
          <button
            className={`jx-nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => onNavigate('settings')}
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>
          <button className="jx-nav-btn" onClick={onOpenAbout}>
            <Info size={18} />
            <span>About JX Music</span>
          </button>
          <a
            className="jx-nav-btn"
            href={import.meta.env.VITE_RELEASE_URL || 'https://jx-music-release.vercel.app'}
            target="_blank"
            rel="noreferrer"
            style={{
              textDecoration: 'none',
              marginTop: 4,
              background: 'var(--jx-accent-dim)',
              color: 'var(--jx-accent)',
              border: '1px solid color-mix(in srgb, var(--jx-accent) 30%, transparent)',
            }}
          >
            <Download size={17} />
            <span>Download APK / EXE</span>
          </a>
        </div>
      </aside>

      {/* Mobile Floating Glass Bottom Navigation */}
      <nav className="jx-mobile-tabs liquid-glass">
        {[
          { id: 'home', label: 'Home', icon: Home },
          { id: 'search', label: 'Search', icon: Search },
          { id: 'flow', label: 'Flow', icon: Sparkles },
          { id: 'library', label: 'Library', icon: Library },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 15px',
                borderRadius: 999,
                border: 'none',
                background: isActive ? 'var(--jx-accent)' : 'transparent',
                color: isActive ? '#000' : 'var(--jx-text-muted)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Icon size={17} />
              {isActive && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>
    </>
  );
}
