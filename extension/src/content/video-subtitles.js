import { createVideoSubtitlesSession } from '../core/video-subtitles-session.js';
import { DEFAULT_SETTINGS } from '../core/settings.js';
import { createEngineProxy } from './engine-proxy.js';

const SWITCH_TAG = 'duizhao-video-subtitles';
const LINE_TAG = 'duizhao-bilingual-subtitle';

const settings = {
  webTargetLanguage: DEFAULT_SETTINGS.webTargetLanguage,
  baseUrl: DEFAULT_SETTINGS.baseUrl,
  model: DEFAULT_SETTINGS.model,
  pausedHosts: [],
  hasKey: false,
};

const session = createVideoSubtitlesSession({
  engine: createEngineProxy(),
  pageUrl: location.href,
  settings,
});

let player = null;
let observer = null;
let lastCaption;
let seenId = videoId(location.href);
let frame = 0;
let queued = false;

function videoId(pageUrl) {
  try {
    const parsed = new URL(pageUrl);
    if (parsed.pathname !== '/watch') return '';
    return parsed.searchParams.get('v') || '';
  } catch {
    return '';
  }
}

function shown(element) {
  if (!element) return false;
  const style = getComputedStyle(element);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

// 直播和首播看播放器上的标记，不看地址。推荐栏里别的片子的「直播」不算。
function detectLive(current) {
  if (!current) return false;
  if (shown(current.querySelector('.ytp-live-badge'))) return true;
  const slate = current.querySelector('.ytp-offline-slate');
  if (shown(slate) && /premiere|首播|直播/i.test(slate.textContent)) return true;
  const scope = document.querySelector('ytd-watch-metadata') ?? current;
  for (const item of scope.querySelectorAll('ytd-badge-supported-renderer')) {
    const text = item.textContent.replace(/\s+/g, '');
    if (text === 'LIVE' || text === 'PREMIERE' || text === '直播' || text === '首播') return true;
  }
  return false;
}

// 只读主视频已经画出来的字幕。广告期间播放器带 ad-showing，广告上的字不送进会话。
// 两行视觉字幕用换行连成一句；译文节点不在这些行里，不会被当成原文。
function readCaption(current) {
  if (!current || current.classList.contains('ad-showing')) return null;
  const win = current.querySelector('.ytp-caption-window-container .caption-window');
  if (!win || !shown(win)) return null;
  const lines = [...win.querySelectorAll('.caption-visual-line')];
  const parts = (lines.length > 0 ? lines : [...win.querySelectorAll('.ytp-caption-segment')])
    .map((line) => line.textContent.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return parts.join('\n') || null;
}

function paint(view) {
  const current = document.querySelector('#movie_player');
  if (!current || !view.showSwitch) {
    current?.querySelector(SWITCH_TAG)?.remove();
    document.querySelector(LINE_TAG)?.remove();
    return;
  }

  let root = current.querySelector(SWITCH_TAG);
  if (!root) {
    root = document.createElement(SWITCH_TAG);
    const note = document.createElement('p');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '视频字幕';
    button.addEventListener('click', () => {
      const playing = document.querySelector('#movie_player');
      session.setLiveOrPremiere(detectLive(playing));
      session.press().then(paint);
    });
    root.append(note, button);
    current.append(root);
  }

  root.querySelector('button').setAttribute('aria-pressed', String(view.on));
  const note = root.querySelector('p');
  const notice = view.notice ?? '';
  if (note.textContent !== notice) note.textContent = notice;
  note.hidden = notice === '';

  const existing = current.querySelector(LINE_TAG);
  if (!view.translation) {
    existing?.remove();
    return;
  }
  const win = current.querySelector('.ytp-caption-window-container .caption-window');
  if (!win) {
    existing?.remove();
    return;
  }
  const line = existing ?? document.createElement(LINE_TAG);
  if (line.textContent !== view.translation) line.textContent = view.translation;
  if (line.parentElement !== win) win.append(line);
}

function bind(current) {
  if (current === player) return;
  observer?.disconnect();
  player = current;
  if (!player) return;
  observer = new MutationObserver(schedule);
  observer.observe(player, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class', 'style'],
  });
}

async function sync() {
  const urlAtStart = location.href;
  const id = videoId(urlAtStart);
  if (id !== seenId) {
    seenId = id;
    lastCaption = undefined;
  }
  session.navigate(urlAtStart);
  session.applySettings();
  const current = document.querySelector('#movie_player');
  bind(current);
  if (!current) {
    paint(session.snapshot());
    return;
  }
  session.setLiveOrPremiere(detectLive(current));
  const text = readCaption(current);
  if (text === lastCaption) {
    paint(session.snapshot());
    return;
  }
  lastCaption = text;
  const view = await session.caption(text);
  if (location.href !== urlAtStart) return;
  paint(view);
}

function schedule() {
  if (frame) {
    queued = true;
    return;
  }
  frame = requestAnimationFrame(() => {
    frame = 0;
    sync().finally(() => {
      if (!queued) return;
      queued = false;
      schedule();
    });
  });
}

async function refreshFacts() {
  const reply = await chrome.runtime.sendMessage({ type: 'video-subtitle-facts' });
  if (!reply?.ok) return;
  settings.webTargetLanguage = reply.webTargetLanguage;
  settings.baseUrl = reply.baseUrl;
  settings.model = reply.model;
  settings.pausedHosts = reply.pausedHosts ?? [];
  settings.hasKey = reply.hasKey;
}

await refreshFacts();
session.applySettings();
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  refreshFacts().then(() => paint(session.applySettings()));
});
document.addEventListener('yt-navigate-finish', schedule);
addEventListener('popstate', schedule);
addEventListener('pagehide', () => {
  lastCaption = undefined;
  session.leave();
});
addEventListener('pageshow', schedule);
new MutationObserver(() => {
  if (document.querySelector('#movie_player') !== player) schedule();
}).observe(document.documentElement, { childList: true, subtree: true });
schedule();
