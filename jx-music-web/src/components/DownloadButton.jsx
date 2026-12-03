import React, { useState, useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import { api } from '../utils/api';

export function DownloadButton({ videoId, title, size = 32, iconSize = 14 }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (!videoId) return null;

  return (
    <div ref={wrapRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className="jx-icon-btn"
        style={{ width: size, height: size }}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title="Download track (MP3 / M4A)"
      >
        <Download size={iconSize} />
      </button>

      {open && (
        <div
          className="liquid-glass"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 6px)',
            minWidth: 164,
            borderRadius: 16,
            padding: 6,
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <a
            href={api.downloadUrl(videoId, title, 'mp3')}
            download
            className="jx-suggestion-item"
            style={{ textDecoration: 'none', padding: '8px 10px', justifyContent: 'space-between' }}
            onClick={() => setOpen(false)}
          >
            <span style={{ fontWeight: 700 }}>MP3</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--jx-text-muted)' }}>320 kbps</span>
          </a>
          <a
            href={api.downloadUrl(videoId, title, 'm4a')}
            download
            className="jx-suggestion-item"
            style={{ textDecoration: 'none', padding: '8px 10px', justifyContent: 'space-between' }}
            onClick={() => setOpen(false)}
          >
            <span style={{ fontWeight: 700 }}>M4A</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--jx-text-muted)' }}>AAC Audio</span>
          </a>
        </div>
      )}
    </div>
  );
}
