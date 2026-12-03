import React, { useEffect, useState, useRef } from 'react';
import { Search, X, Sliders, Clock, Sparkles, ArrowLeft, MonitorDown } from 'lucide-react';
import { api } from '../utils/api';

export function TopBar({
  searchQuery,
  setSearchQuery,
  onSubmitSearch,
  canGoBack,
  onBack,
  onOpenEq,
  onOpenHistory,
  onOpenFlow,
  sleepRemainingSec,
  canInstallApp,
  onInstallApp,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [focused, setFocused] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!q || !focused) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .getSuggestions(q)
        .then((res) => setSuggestions(res.suggestions || []))
        .catch(() => setSuggestions([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, focused]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="jx-topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
        {canGoBack && (
          <button className="jx-icon-btn" onClick={onBack} title="Back">
            <ArrowLeft size={18} />
          </button>
        )}

        <div className="jx-search-wrap" ref={wrapRef}>
          <Search
            size={17}
            style={{
              position: 'absolute',
              left: 15,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--jx-text-dim)',
              pointerEvents: 'none',
            }}
          />
          <input
            className="jx-search-input"
            type="text"
            placeholder="Search songs, artists, albums, lyrics..."
            value={searchQuery}
            onFocus={() => setFocused(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim()) {
                setFocused(false);
                onSubmitSearch(searchQuery.trim());
              }
            }}
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSuggestions([]);
              }}
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--jx-text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}

          {focused && suggestions.length > 0 && (
            <div className="jx-suggestions-dropdown liquid-glass">
              {suggestions.map((s) => (
                <button
                  key={s}
                  className="jx-suggestion-item"
                  onClick={() => {
                    setSearchQuery(s);
                    setFocused(false);
                    onSubmitSearch(s);
                  }}
                >
                  <Search size={14} style={{ color: 'var(--jx-accent)' }} />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {canInstallApp && (
          <button
            className="btn-primary"
            style={{ padding: '7px 14px', fontSize: '0.8rem' }}
            onClick={onInstallApp}
            title="Install JX Music as a Desktop App on your Laptop"
          >
            <MonitorDown size={15} /> Install App
          </button>
        )}
        {sleepRemainingSec > 0 && (
          <span
            style={{
              fontSize: '0.76rem',
              padding: '5px 10px',
              borderRadius: 999,
              background: 'var(--jx-accent-dim)',
              color: 'var(--jx-accent)',
              fontWeight: 700,
            }}
          >
            Sleep {Math.ceil(sleepRemainingSec / 60)}m
          </span>
        )}
        <button className="jx-icon-btn" onClick={onOpenHistory} title="Listening History">
          <Clock size={17} />
        </button>
        <button className="jx-icon-btn" onClick={onOpenFlow} title="Music Flow">
          <Sparkles size={17} />
        </button>
        <button className="jx-icon-btn" onClick={onOpenEq} title="Equalizer & DSP">
          <Sliders size={17} />
        </button>
      </div>
    </header>
  );
}
