/* ============================================================
   arcadegameweb/online-games.js
   Multi-API Browser Games Aggregator
   Providers:
     1. GameMonetize     (Live JSON Feed - CORS enabled)
     2. GameDistribution (Live JSON Feed - CORS enabled)
     3. HTMLGames        (Local JSON/JS Catalog Snapshot - CORS-safe)
   ============================================================ */

(function () {
  const CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit
  const PAGE_SIZE = 24;

  const API_ENDPOINTS = {
    gamemonetize: 'https://gamemonetize.com/feed.php?format=0&num=60&page=1',
    gamedistribution: 'https://catalog.api.gamedistribution.com/api/v2.0/rss/All/?format=json&amount=60&page=1',
  };

  const state = {
    bySource: {
      GameMonetize: [],
      GameDistribution: [],
      HTMLGames: [],
    },
    sourceStatus: {
      GameMonetize: 'loading',
      GameDistribution: 'loading',
      HTMLGames: 'loading',
    },
    activeSource: 'all',
    activeCategory: 'all',
    searchQuery: '',
    visibleCount: PAGE_SIZE,
    currentGame: null,
  };

  // ─── Helpers ──────────────────────────────────────────────
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function readCache(key) {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts > CACHE_TTL_MS) {
        sessionStorage.removeItem(key);
        return null;
      }
      return parsed.data;
    } catch {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
    } catch {
      // Ignore quota errors
    }
  }

  function fetchWithTimeout(url, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    return fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timer));
  }

  // ─── Normalizers ──────────────────────────────────────────
  function normalizeGameMonetize(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter((g) => g && g.url && g.title)
      .map((g) => ({
        id: `gm_${g.id || Math.random().toString(36).slice(2, 9)}`,
        title: g.title.trim(),
        description: (g.description || '').trim(),
        instructions: (g.instructions || '').trim(),
        category: (g.category || 'Arcade').trim(),
        thumb: g.thumb || '',
        url: g.url,
        width: Number(g.width) || 800,
        height: Number(g.height) || 600,
        source: 'GameMonetize',
      }));
  }

  function normalizeGameDistribution(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter((g) => g && g.Url && g.Title)
      .map((g) => {
        const assets = Array.isArray(g.Asset) ? g.Asset : [];
        // Prefer 512x384 or 512x512 thumbnail
        const thumb =
          assets.find((a) => a.includes('512x384')) ||
          assets.find((a) => a.includes('512x512')) ||
          assets[0] ||
          '';
        const category =
          Array.isArray(g.Category) && g.Category.length > 0
            ? g.Category[0]
            : 'Arcade';
        return {
          id: `gd_${g.Md5 || Math.random().toString(36).slice(2, 9)}`,
          title: g.Title.trim(),
          description: (g.Description || '').trim(),
          instructions: (g.Instructions || '').trim(),
          category: String(category).trim(),
          thumb,
          url: g.Url,
          width: Number(g.Width) || 1280,
          height: Number(g.Height) || 720,
          source: 'GameDistribution',
        };
      });
  }

  function normalizeHTMLGames(items) {
    if (!Array.isArray(items)) return [];
    return items
      .filter((g) => g && g.url && (g.title || g.name))
      .map((g) => ({
        id: g.id || `hg_${Math.random().toString(36).slice(2, 9)}`,
        title: (g.title || g.name).trim(),
        description: (g.description || '').trim(),
        instructions: 'Mainkan langsung menggunakan mouse atau layar sentuh.',
        category: (g.category || 'Classic').trim(),
        thumb: g.thumb || g.thumb5 || g.thumb3 || g.thumb1 || '',
        url: g.url,
        width: Number(g.width) || 800,
        height: Number(g.height) || 480,
        source: 'HTMLGames',
      }));
  }

  // ─── API Fetchers ─────────────────────────────────────────
  async function loadGameMonetize(forceRefresh = false) {
    const cacheKey = 'arcade_cache_gm_v1';
    if (!forceRefresh) {
      const cached = readCache(cacheKey);
      if (cached) {
        state.bySource.GameMonetize = cached;
        state.sourceStatus.GameMonetize = 'ready';
        return;
      }
    }
    state.sourceStatus.GameMonetize = 'loading';
    try {
      const res = await fetchWithTimeout(API_ENDPOINTS.gamemonetize);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const normalized = normalizeGameMonetize(json);
      state.bySource.GameMonetize = normalized;
      state.sourceStatus.GameMonetize = 'ready';
      writeCache(cacheKey, normalized);
    } catch (err) {
      console.warn('[GameMonetize] Gagal memuat feed:', err);
      state.sourceStatus.GameMonetize = 'error';
    }
  }

  async function loadGameDistribution(forceRefresh = false) {
    const cacheKey = 'arcade_cache_gd_v1';
    if (!forceRefresh) {
      const cached = readCache(cacheKey);
      if (cached) {
        state.bySource.GameDistribution = cached;
        state.sourceStatus.GameDistribution = 'ready';
        return;
      }
    }
    state.sourceStatus.GameDistribution = 'loading';
    try {
      const res = await fetchWithTimeout(API_ENDPOINTS.gamedistribution);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const normalized = normalizeGameDistribution(json);
      state.bySource.GameDistribution = normalized;
      state.sourceStatus.GameDistribution = 'ready';
      writeCache(cacheKey, normalized);
    } catch (err) {
      console.warn('[GameDistribution] Gagal memuat feed:', err);
      state.sourceStatus.GameDistribution = 'error';
    }
  }

  async function loadHTMLGames() {
    state.sourceStatus.HTMLGames = 'loading';
    try {
      // Gunakan data pre-loaded JS agar 100% aman dari CORS (termasuk mode file://)
      if (Array.isArray(window.HTMLGAMES_CATALOG) && window.HTMLGAMES_CATALOG.length > 0) {
        state.bySource.HTMLGames = normalizeHTMLGames(window.HTMLGAMES_CATALOG);
        state.sourceStatus.HTMLGames = 'ready';
        return;
      }
      // Fallback ke file JSON lokal jika dijalankan lewat HTTP server
      const res = await fetchWithTimeout('data/htmlgames-catalog.json', 8000);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      state.bySource.HTMLGames = normalizeHTMLGames(json);
      state.sourceStatus.HTMLGames = 'ready';
    } catch (err) {
      console.warn('[HTMLGames] Gagal memuat katalog:', err);
      state.sourceStatus.HTMLGames = 'error';
    }
  }

  // ─── Data Interleaving & Filtering ────────────────────────
  function getAllGamesInterleaved() {
    const lists = [
      state.bySource.GameMonetize,
      state.bySource.GameDistribution,
      state.bySource.HTMLGames,
    ];
    const maxLen = Math.max(...lists.map((l) => l.length), 0);
    const merged = [];
    for (let i = 0; i < maxLen; i++) {
      for (const list of lists) {
        if (i < list.length) merged.push(list[i]);
      }
    }
    return merged;
  }

  function getSourcePool() {
    if (state.activeSource === 'all') return getAllGamesInterleaved();
    return state.bySource[state.activeSource] || [];
  }

  function getFilteredGames() {
    const pool = getSourcePool();
    const q = state.searchQuery.trim().toLowerCase();

    return pool.filter((game) => {
      if (state.activeCategory !== 'all' && game.category !== state.activeCategory) {
        return false;
      }
      if (q) {
        const hay = `${game.title} ${game.category} ${game.description} ${game.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ─── UI Rendering ─────────────────────────────────────────
  function updateCountsUI() {
    const gmCount = state.bySource.GameMonetize.length;
    const gdCount = state.bySource.GameDistribution.length;
    const hgCount = state.bySource.HTMLGames.length;
    const totalOnline = gmCount + gdCount + hgCount;

    const setEl = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setEl('count-all', totalOnline);
    setEl('count-gm', state.sourceStatus.GameMonetize === 'loading' ? '...' : gmCount);
    setEl('count-gd', state.sourceStatus.GameDistribution === 'loading' ? '...' : gdCount);
    setEl('count-hg', state.sourceStatus.HTMLGames === 'loading' ? '...' : hgCount);

    // Update dashboard header stat if present
    const onlineStat = document.getElementById('stat-online-games');
    if (onlineStat) {
      onlineStat.textContent = totalOnline > 0 ? `${totalOnline}+` : '...';
    }
  }

  function populateCategorySelect() {
    const select = document.getElementById('online-category-filter');
    if (!select) return;

    const pool = getSourcePool();
    const categories = [...new Set(pool.map((g) => g.category).filter(Boolean))].sort();
    const current = state.activeCategory;

    select.innerHTML = `<option value="all">Semua Kategori (${categories.length})</option>`;
    categories.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      if (cat === current) opt.selected = true;
      select.appendChild(opt);
    });

    if (current !== 'all' && !categories.includes(current)) {
      state.activeCategory = 'all';
      select.value = 'all';
    }
  }

  function getSourceBadgeClass(source) {
    if (source === 'GameMonetize') return 'source-badge-gm';
    if (source === 'GameDistribution') return 'source-badge-gd';
    return 'source-badge-hg';
  }

  function renderGrid() {
    const grid = document.getElementById('online-games-grid');
    const loadMoreWrap = document.getElementById('online-load-more-wrap');
    const loadMoreBtn = document.getElementById('online-load-more-btn');
    const resultInfo = document.getElementById('online-result-info');
    if (!grid) return;

    const filtered = getFilteredGames();
    const anyLoading = Object.values(state.sourceStatus).some((s) => s === 'loading');

    if (filtered.length === 0) {
      if (loadMoreWrap) loadMoreWrap.style.display = 'none';
      if (anyLoading) {
        grid.innerHTML = `
          <div class="online-empty-state">
            <div class="online-spinner"></div>
            <p>Memuat katalog game dari API publik...</p>
          </div>
        `;
      } else {
        grid.innerHTML = `
          <div class="online-empty-state">
            <div style="font-size:2.5rem;margin-bottom:0.5rem;">🎮</div>
            <p>Tidak ada game yang cocok dengan filter atau pencarian kamu.</p>
          </div>
        `;
      }
      if (resultInfo) resultInfo.textContent = '0 game ditampilkan';
      return;
    }

    const slice = filtered.slice(0, state.visibleCount);
    if (resultInfo) {
      resultInfo.textContent = `Menampilkan ${slice.length} dari ${filtered.length} game`;
    }

    grid.innerHTML = slice
      .map(
        (game) => `
      <article class="online-game-card" data-game-id="${escapeHtml(game.id)}" tabindex="0" role="button" aria-label="Mainkan ${escapeHtml(game.title)}">
        <div class="online-thumb-wrap">
          <img
            src="${escapeHtml(game.thumb)}"
            alt="${escapeHtml(game.title)}"
            loading="lazy"
            decoding="async"
            onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
          />
          <div class="online-thumb-fallback" style="display:none;">🎮</div>
          <span class="online-source-badge ${getSourceBadgeClass(game.source)}">${escapeHtml(game.source)}</span>
          <div class="online-play-overlay">
            <span class="online-play-pill">▶ Mainkan</span>
          </div>
        </div>
        <div class="online-card-body">
          <h3 class="online-card-title" title="${escapeHtml(game.title)}">${escapeHtml(game.title)}</h3>
          <div class="online-card-meta">
            <span class="online-cat-chip">${escapeHtml(game.category)}</span>
            <span class="online-card-arrow">→</span>
          </div>
        </div>
      </article>
    `
      )
      .join('');

    // Wire click & keyboard events
    const lookup = new Map(slice.map((g) => [g.id, g]));
    grid.querySelectorAll('.online-game-card').forEach((card) => {
      const open = () => {
        const game = lookup.get(card.dataset.gameId);
        if (game) openGamePlayer(game);
      };
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });

    if (loadMoreWrap && loadMoreBtn) {
      const remaining = filtered.length - slice.length;
      if (remaining > 0) {
        loadMoreWrap.style.display = 'flex';
        loadMoreBtn.textContent = `Muat Lebih Banyak (+${Math.min(remaining, PAGE_SIZE)} dari ${remaining} tersisa)`;
      } else {
        loadMoreWrap.style.display = 'none';
      }
    }
  }

  // ─── Neon Iframe Game Player Modal ────────────────────────
  function buildEmbedUrl(game) {
    if (game.source === 'GameDistribution') {
      const sep = game.url.includes('?') ? '&' : '?';
      const ref = window.location.href.startsWith('http')
        ? window.location.href
        : 'https://arcadegamehub.local/';
      return `${game.url}${sep}gd_sdk_referrer_url=${encodeURIComponent(ref)}`;
    }
    return game.url;
  }

  function openGamePlayer(game) {
    const modal = document.getElementById('game-player-modal');
    const iframe = document.getElementById('game-player-iframe');
    const titleEl = document.getElementById('player-game-title');
    const sourceEl = document.getElementById('player-game-source');
    const catEl = document.getElementById('player-game-category');
    const descEl = document.getElementById('player-game-desc');
    const instEl = document.getElementById('player-game-instructions');
    const infoPanel = document.getElementById('player-info-panel');
    const extLink = document.getElementById('player-external-link');
    const loader = document.getElementById('player-iframe-loader');

    if (!modal || !iframe) return;

    state.currentGame = game;

    titleEl.textContent = game.title;
    sourceEl.textContent = game.source;
    sourceEl.className = `online-source-badge ${getSourceBadgeClass(game.source)}`;
    catEl.textContent = game.category;
    descEl.textContent = game.description || 'Nikmati game HTML5 langsung di browser.';
    instEl.textContent = game.instructions || 'Gunakan mouse, keyboard, atau layar sentuh untuk bermain.';

    if (infoPanel) infoPanel.classList.remove('open');
    if (extLink) extLink.href = game.url;
    if (loader) loader.style.display = 'flex';

    let loaderTimeout = setTimeout(() => {
      if (loader) loader.style.display = 'none';
    }, 3000);

    iframe.onload = () => {
      clearTimeout(loaderTimeout);
      if (loader) loader.style.display = 'none';
    };
    iframe.src = buildEmbedUrl(game);

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeGamePlayer() {
    const modal = document.getElementById('game-player-modal');
    const iframe = document.getElementById('game-player-iframe');
    if (!modal) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    modal.classList.remove('active');
    document.body.style.overflow = '';
    if (iframe) iframe.src = 'about:blank';
    state.currentGame = null;
  }

  function togglePlayerFullscreen() {
    const stage = document.getElementById('player-stage');
    if (!stage) return;
    if (!document.fullscreenElement) {
      if (stage.requestFullscreen) {
        stage.requestFullscreen().catch(() => {
          if (typeof showToast === 'function') {
            showToast('Browser tidak mendukung fullscreen di mode ini.', 'warning');
          }
        });
      }
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  // ─── Event Wiring & Initialization ────────────────────────
  async function loadAllProviders(forceRefresh = false) {
    renderGrid();
    updateCountsUI();

    const tasks = [
      loadHTMLGames().then(() => {
        updateCountsUI();
        populateCategorySelect();
        renderGrid();
      }),
      loadGameMonetize(forceRefresh).then(() => {
        updateCountsUI();
        populateCategorySelect();
        renderGrid();
      }),
      loadGameDistribution(forceRefresh).then(() => {
        updateCountsUI();
        populateCategorySelect();
        renderGrid();
      }),
    ];

    await Promise.allSettled(tasks);

    if (forceRefresh && typeof showToast === 'function') {
      const total =
        state.bySource.GameMonetize.length +
        state.bySource.GameDistribution.length +
        state.bySource.HTMLGames.length;
      showToast(`Katalog diperbarui! ${total} game siap dimainkan.`, 'success', 2500);
    }
  }

  function bindEvents() {
    // Source filter tabs
    document.querySelectorAll('.api-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.api-tab-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.activeSource = btn.dataset.source || 'all';
        state.visibleCount = PAGE_SIZE;
        populateCategorySelect();
        renderGrid();
      });
    });

    // Category select
    const catSelect = document.getElementById('online-category-filter');
    if (catSelect) {
      catSelect.addEventListener('change', (e) => {
        state.activeCategory = e.target.value;
        state.visibleCount = PAGE_SIZE;
        renderGrid();
      });
    }

    // Search input (debounced)
    const searchInput = document.getElementById('online-search-input');
    if (searchInput) {
      let timer;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          state.searchQuery = e.target.value;
          state.visibleCount = PAGE_SIZE;
          renderGrid();
        }, 180);
      });
    }

    // Refresh button
    const refreshBtn = document.getElementById('online-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        state.visibleCount = PAGE_SIZE;
        loadAllProviders(true);
      });
    }

    // Load more button
    const loadMoreBtn = document.getElementById('online-load-more-btn');
    if (loadMoreBtn) {
      loadMoreBtn.addEventListener('click', () => {
        state.visibleCount += PAGE_SIZE;
        renderGrid();
      });
    }

    // Modal controls
    const closeBtn = document.getElementById('player-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeGamePlayer);

    const fsBtn = document.getElementById('player-fullscreen-btn');
    if (fsBtn) fsBtn.addEventListener('click', togglePlayerFullscreen);

    const infoBtn = document.getElementById('player-info-btn');
    const infoPanel = document.getElementById('player-info-panel');
    if (infoBtn && infoPanel) {
      infoBtn.addEventListener('click', () => {
        infoPanel.classList.toggle('open');
      });
    }

    const modal = document.getElementById('game-player-modal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeGamePlayer();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
        closeGamePlayer();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    loadAllProviders(false);
  });
})();
