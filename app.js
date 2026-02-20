import { SimplePool } from 'https://esm.sh/nostr-tools@2.10.4/pool?bundle';
import * as nip19 from 'https://esm.sh/nostr-tools@2.10.4/nip19?bundle';
import { marked } from 'https://esm.sh/marked@15.0.4?bundle';

// ── Config ──
const RELAYS = [
  'wss://relay.damus.io',
  'wss://nos.lol',
  'wss://relay.nostr.band'
];
const STORAGE_KEY = 'nostrlizer-last-hashtag';
const MAX_ARTICLES = 21;

// ── State ──
let articles = [];
let profiles = {};
let filterMode = 'OR';
let checkedTags = new Set();

// ── DOM refs ──
const promptOverlay = document.getElementById('prompt-overlay');
const hashtagInput = document.getElementById('hashtag-input');
const promptSubmit = document.getElementById('prompt-submit');
const headerTag = document.getElementById('header-tag');
const searchAgain = document.getElementById('search-again');
const statusEl = document.getElementById('status');
const appEl = document.getElementById('app');
const cardsEl = document.getElementById('cards');
const tagListEl = document.getElementById('tag-list');
const showingCount = document.getElementById('showing-count');
const btnOr = document.getElementById('btn-or');
const btnAnd = document.getElementById('btn-and');
const articleOverlay = document.getElementById('article-overlay');
const modalTitle = document.getElementById('modal-title');
const modalAvatar = document.getElementById('modal-avatar');
const modalAuthorName = document.getElementById('modal-author-name');
const modalTime = document.getElementById('modal-time');
const modalTags = document.getElementById('modal-tags');
const modalContent = document.getElementById('modal-content');
const modalClose = document.getElementById('modal-close');

// ── Pool ──
const pool = new SimplePool();

// ── Init ──
const saved = localStorage.getItem(STORAGE_KEY);
if (saved) {
  hashtagInput.value = saved;
  onSearch();
} else {
  hashtagInput.focus();
}

promptSubmit.addEventListener('click', onSearch);
hashtagInput.addEventListener('keydown', e => { if (e.key === 'Enter') onSearch(); });
searchAgain.addEventListener('click', () => {
  promptOverlay.classList.remove('hidden');
  appEl.classList.remove('visible');
  statusEl.classList.add('hidden');
  hashtagInput.focus();
});

// ── AND/OR toggle ──
btnOr.addEventListener('click', () => { filterMode = 'OR'; btnOr.classList.add('active'); btnAnd.classList.remove('active'); renderCards(); });
btnAnd.addEventListener('click', () => { filterMode = 'AND'; btnAnd.classList.add('active'); btnOr.classList.remove('active'); renderCards(); });

// ── Article modal ──
modalClose.addEventListener('click', closeModal);

function closeModal() { articleOverlay.classList.remove('open'); document.body.style.overflow = ''; }

// ── Search ──
function onSearch() {
  let tag = hashtagInput.value.trim().toLowerCase().replace(/^#/, '');
  if (!tag) return;

  localStorage.setItem(STORAGE_KEY, tag);
  promptOverlay.classList.add('hidden');
  headerTag.textContent = `#${tag}`;
  appEl.classList.remove('visible');
  statusEl.classList.remove('hidden');
  statusEl.textContent = 'Connecting to relays...';

  articles = [];
  profiles = {};
  checkedTags = new Set();
  cardsEl.innerHTML = '';
  tagListEl.innerHTML = '';

  fetchArticles(tag);
}

function searchByTag(tag) {
  closeModal();
  hashtagInput.value = tag;
  onSearch();
}

// ── Fetch Articles ──
function fetchArticles(tag) {
  const seen = new Set();
  let eoseCount = 0;

  const sub = pool.subscribeMany(
    RELAYS,
    [{ kinds: [30023], '#t': [tag], limit: MAX_ARTICLES }],
    {
      onevent(event) {
        if (seen.has(event.id) || articles.length >= MAX_ARTICLES) return;
        seen.add(event.id);
        articles.push(event);
        articles.sort((a, b) => b.created_at - a.created_at);
        if (articles.length > MAX_ARTICLES) articles.length = MAX_ARTICLES;
        statusEl.textContent = `Found ${articles.length}/${MAX_ARTICLES} articles...`;
      },
      oneose() {
        eoseCount++;
        if (eoseCount >= RELAYS.length) {
          sub.close();
          onArticlesLoaded();
        }
      }
    }
  );

  // Timeout fallback
  setTimeout(() => {
    sub.close();
    if (!appEl.classList.contains('visible')) onArticlesLoaded();
  }, 8000);
}

function onArticlesLoaded() {
  if (articles.length === 0) {
    statusEl.textContent = 'No articles found for this hashtag. Try another search.';
    return;
  }
  statusEl.classList.add('hidden');
  appEl.classList.add('visible');
  buildTagList();
  renderCards();
  fetchProfiles();
}

// ── Profiles ──
function fetchProfiles() {
  const pubkeys = [...new Set(articles.map(a => a.pubkey))];
  if (pubkeys.length === 0) return;

  const sub = pool.subscribeMany(
    RELAYS,
    [{ kinds: [0], authors: pubkeys }],
    {
      onevent(event) {
        if (profiles[event.pubkey] && profiles[event.pubkey].created_at > event.created_at) return;
        try {
          const meta = JSON.parse(event.content);
          profiles[event.pubkey] = { ...meta, created_at: event.created_at };
          updateAuthorUI(event.pubkey, meta);
        } catch {}
      },
      oneose() {
        sub.close();
      }
    }
  );
  setTimeout(() => sub.close(), 6000);
}

function updateAuthorUI(pubkey, meta) {
  const name = meta.display_name || meta.name || shortenKey(pubkey);
  const pic = meta.picture || '';
  document.querySelectorAll(`[data-pubkey="${pubkey}"]`).forEach(card => {
    const nameEl = card.querySelector('.card-name');
    const avatarEl = card.querySelector('.card-avatar');
    if (nameEl) nameEl.textContent = name;
    if (avatarEl && pic) { avatarEl.src = pic; avatarEl.onerror = () => { avatarEl.src = ''; }; }
  });
}

// ── Tag List ──
function buildTagList() {
  const tagCounts = {};
  for (const article of articles) {
    for (const t of article.tags) {
      if (t[0] === 't' && t[1]) {
        const val = t[1].toLowerCase();
        tagCounts[val] = (tagCounts[val] || 0) + 1;
      }
    }
  }
  const sorted = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
  tagListEl.innerHTML = '';
  for (const [tag, count] of sorted) {
    const id = `tag-${tag}`;
    const item = document.createElement('div');
    item.className = 'tag-item';
    item.innerHTML = `
      <input type="checkbox" id="${id}" value="${tag}">
      <label for="${id}">${tag}</label>
      <span class="count">${count}</span>
    `;
    item.querySelector('input').addEventListener('change', e => {
      if (e.target.checked) checkedTags.add(tag); else checkedTags.delete(tag);
      renderCards();
    });
    tagListEl.appendChild(item);
  }
}

// ── Render Cards ──
function renderCards() {
  const filtered = getFilteredArticles();
  cardsEl.innerHTML = '';
  for (const article of filtered) {
    const title = getTag(article, 'title') || article.content?.slice(0, 80) || 'Untitled';
    const tags = article.tags.filter(t => t[0] === 't' && t[1]).map(t => t[1].toLowerCase());
    const meta = profiles[article.pubkey];
    const name = meta ? (meta.display_name || meta.name || shortenKey(article.pubkey)) : shortenKey(article.pubkey);
    const pic = meta?.picture || '';
    const ts = article.created_at;

    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.pubkey = article.pubkey;
    card.innerHTML = `
      <div class="card-title">${escapeHtml(title)}</div>
      <div class="card-author">
        <img class="card-avatar" src="${escapeHtml(pic)}" alt="" onerror="this.style.display='none'">
        <span class="card-name">${escapeHtml(name)}</span>
      </div>
      <div class="card-meta">
        <span class="card-time" title="${new Date(ts * 1000).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}">${relativeTime(ts)}</span>
        <div class="card-tags">${tags.slice(0, 4).map(t => `<span class="card-tag">${escapeHtml(t)}</span>`).join('')}</div>
      </div>
    `;
    card.addEventListener('click', () => openModal(article));
    cardsEl.appendChild(card);
  }
  showingCount.textContent = `Showing ${filtered.length} of ${articles.length} articles`;
}

function getFilteredArticles() {
  if (checkedTags.size === 0) return articles;
  return articles.filter(article => {
    const articleTags = new Set(article.tags.filter(t => t[0] === 't' && t[1]).map(t => t[1].toLowerCase()));
    if (filterMode === 'OR') {
      return [...checkedTags].some(t => articleTags.has(t));
    } else {
      return [...checkedTags].every(t => articleTags.has(t));
    }
  });
}

// ── Modal ──
function openModal(article) {
  const title = getTag(article, 'title') || 'Untitled';
  const meta = profiles[article.pubkey];
  const name = meta ? (meta.display_name || meta.name || shortenKey(article.pubkey)) : shortenKey(article.pubkey);
  const pic = meta?.picture || '';
  const tags = article.tags.filter(t => t[0] === 't' && t[1]).map(t => t[1].toLowerCase());
  const ts = article.created_at;

  modalTitle.textContent = title;
  modalAvatar.src = pic;
  modalAvatar.style.display = pic ? '' : 'none';
  modalAvatar.onerror = () => { modalAvatar.style.display = 'none'; };
  modalAuthorName.textContent = name;
  modalTime.textContent = `${relativeTime(ts)} — ${new Date(ts * 1000).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}`;
  modalTags.innerHTML = tags.map(t => `<span class="modal-tag clickable" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`).join('');
  modalTags.querySelectorAll('.modal-tag.clickable').forEach(el => {
    el.addEventListener('click', () => { searchByTag(el.dataset.tag); });
  });
  modalContent.innerHTML = marked.parse(article.content || '');

  articleOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.getElementById('article-modal').scrollTop = 0;
}

// ── Helpers ──
function getTag(event, name) {
  const t = event.tags.find(t => t[0] === name);
  return t ? t[1] : null;
}

function shortenKey(hex) {
  try { return nip19.npubEncode(hex).slice(0, 12) + '...'; } catch { return hex.slice(0, 10) + '...'; }
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

function relativeTime(ts) {
  const diff = Math.floor(Date.now() / 1000) - ts;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
  if (diff < 31536000) return `${Math.floor(diff / 2592000)}mo ago`;
  return `${Math.floor(diff / 31536000)}y ago`;
}
