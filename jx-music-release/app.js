(function () {
  const cfg = window.JX_RELEASES || { downloads: [] };

  // Allow quick query-string overrides for testing mirror links: ?apk=...&setup=...&portable=...
  const params = new URLSearchParams(window.location.search);
  const overrideMap = {
    'android-apk': params.get('apk'),
    'windows-setup': params.get('setup') || params.get('exe'),
    'windows-portable': params.get('portable'),
  };

  const tagEl = document.getElementById('hero-release-tag');
  if (tagEl && cfg.versionTag) tagEl.textContent = cfg.versionTag;

  const webLinks = ['nav-web-player', 'hero-web-btn', 'notice-web-link'];
  for (const id of webLinks) {
    const el = document.getElementById(id);
    if (el && cfg.webPlayerUrl) el.href = cfg.webPlayerUrl;
  }

  for (const id of ['nav-github', 'footer-github']) {
    const el = document.getElementById(id);
    if (el && cfg.githubRepoUrl) el.href = cfg.githubRepoUrl;
  }

  const modal = document.getElementById('notice-modal');
  const noticeTitle = document.getElementById('notice-title');
  const noticeBody = document.getElementById('notice-body');
  const closeBtn = document.getElementById('notice-close');

  const showPendingNotice = (item, mirrorName) => {
    if (!modal) return;
    noticeTitle.textContent = `${item.fileName} (${mirrorName})`;
    noticeBody.innerHTML = `The <strong>${mirrorName}</strong> link for <code>${item.fileName}</code> hasn't been added yet. Upload the file to Google Drive or TeraBox and paste its URL in <code>downloads-config.js</code>.`;
    modal.classList.remove('hidden');
  };

  closeBtn?.addEventListener('click', () => modal?.classList.add('hidden'));
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  const container = document.getElementById('download-cards');
  if (!container) return;

  for (const item of cfg.downloads || []) {
    const overrideUrl = overrideMap[item.id] || '';
    const driveUrl = overrideUrl || item.driveUrl || '';
    const teraboxUrl = item.teraboxUrl || '';
    const primaryUrl = driveUrl || teraboxUrl;

    const card = document.createElement('article');
    card.id = item.id;
    card.className = 'dl-card liquid-card';

    card.innerHTML = `
      <div class="dl-card-top">
        <span class="dl-platform">${item.badge}</span>
        <span class="dl-size">${item.version} • ${item.size}</span>
      </div>
      <div>
        <h3 class="dl-title">${item.title}</h3>
        <div class="dl-filename">${item.fileName}</div>
      </div>
      <div class="dl-req">${item.requirement}</div>
      <ul class="dl-list">
        ${(item.highlights || []).map((h) => `<li>${h}</li>`).join('')}
      </ul>
      <div class="dl-actions">
        <a
          class="btn-primary ${primaryUrl ? '' : 'btn-pending'}"
          href="${primaryUrl || '#'}"
          ${primaryUrl ? 'target="_blank" rel="noreferrer"' : ''}
          data-action="primary"
        >
          ${primaryUrl ? `Download ${item.platform}` : `Download ${item.fileName} (Link Soon)`}
        </a>
        <div class="mirror-row">
          <a
            class="btn-ghost btn-sm ${driveUrl ? '' : 'btn-pending'}"
            href="${driveUrl || '#'}"
            ${driveUrl ? 'target="_blank" rel="noreferrer"' : ''}
            data-action="drive"
          >
            Google Drive
          </a>
          <a
            class="btn-ghost btn-sm ${teraboxUrl ? '' : 'btn-pending'}"
            href="${teraboxUrl || '#'}"
            ${teraboxUrl ? 'target="_blank" rel="noreferrer"' : ''}
            data-action="terabox"
          >
            TeraBox
          </a>
        </div>
        <div class="mirror-status">
          ${
            primaryUrl
              ? 'Mirror active • Ready to download'
              : 'Ready for Google Drive / TeraBox link in downloads-config.js'
          }
        </div>
      </div>
    `;

    card.querySelector('[data-action="primary"]')?.addEventListener('click', (e) => {
      if (!primaryUrl) {
        e.preventDefault();
        showPendingNotice(item, 'Google Drive / TeraBox');
      }
    });
    card.querySelector('[data-action="drive"]')?.addEventListener('click', (e) => {
      if (!driveUrl) {
        e.preventDefault();
        showPendingNotice(item, 'Google Drive');
      }
    });
    card.querySelector('[data-action="terabox"]')?.addEventListener('click', (e) => {
      if (!teraboxUrl) {
        e.preventDefault();
        showPendingNotice(item, 'TeraBox');
      }
    });

    container.appendChild(card);
  }
})();
