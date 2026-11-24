import { EngineError, countMismatchError } from './engine.js';
import { PAUSED_NOTICE, isPausedAt } from './pause.js';
import { isAllowed } from './paywall.js';

const NOT_ALLOWED = '视频字幕暂未开放。';
const LIVE_NOTICE = '这支正在直播或首播，这一期不做视频字幕。';
const MISSING_KEY = '还没有填写密钥，请先在设置里填写密钥。';
const NUMBERS_ONLY = /^[\p{Nd}\s.,:/-]+$/u;

function view({ showSwitch = false, on = false, notice = null, translation = null } = {}) {
  return { showSwitch, on, notice, translation };
}

// 桌面版观看页才有视频标识。Shorts、嵌入、移动站和 youtu.be 短链都不是。
function watchVideoId(pageUrl) {
  let parsed;
  try {
    parsed = new URL(pageUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'youtube.com' && host !== 'www.youtube.com') return null;
  if (parsed.pathname !== '/watch') return null;
  return parsed.searchParams.get('v') || null;
}

function normalizeCaption(text) {
  return typeof text === 'string' ? text.trim() : '';
}

function worthSending(text) {
  return [...text].length >= 2 && !NUMBERS_ONLY.test(text);
}

// 内容脚本只拿这些事实。密钥留在后台，这里只有「填了没有」。
export function videoSubtitleFacts(settings) {
  return {
    hasKey: Boolean(settings.apiKey?.trim()),
    webTargetLanguage: settings.webTargetLanguage,
    baseUrl: settings.baseUrl,
    model: settings.model,
    pausedHosts: settings.pausedHosts ?? [],
  };
}

export function createVideoSubtitlesSession({
  engine,
  pageUrl,
  settings,
  liveOrPremiere = false,
  allowed = isAllowed,
}) {
  let url = pageUrl;
  let live = liveOrPremiere;
  let currentRaw = null;
  let on = false;
  let notice = null;
  let translation = null;
  let shownFor = null;
  let token = 0;
  // 去掉首尾空白后的字幕、目标语言、根地址、模型名 → 这一次的译文。关掉和暂停都不清。
  const memory = new Map();

  const showSwitch = () => watchVideoId(url) != null;
  const pausedNow = () => isPausedAt(url, settings.pausedHosts ?? []);

  function resetLine() {
    on = false;
    notice = null;
    translation = null;
    currentRaw = null;
    token += 1;
    shownFor = null;
    memory.clear();
  }

  function keyFilled() {
    if (typeof settings.hasKey === 'boolean') return settings.hasKey;
    return Boolean(settings.apiKey?.trim());
  }

  function clearShownIfDifferent(text) {
    if (shownFor === text) return;
    translation = null;
    shownFor = null;
  }

  function failCurrent(message, text) {
    on = false;
    notice = message;
    if (shownFor !== text) {
      translation = null;
      shownFor = null;
    }
  }

  function memoryKey(text) {
    return JSON.stringify([text, settings.webTargetLanguage, settings.baseUrl, settings.model]);
  }

  function remember(text) {
    const key = memoryKey(text);
    const existing = memory.get(key);
    if (existing) return existing;
    const pending = engine.translate([text], settings.webTargetLanguage).then((translations) => {
      if (!Array.isArray(translations) || translations.length !== 1 || typeof translations[0] !== 'string') {
        throw countMismatchError();
      }
      return translations[0];
    });
    memory.set(key, pending);
    pending.catch(() => {
      if (memory.get(key) === pending) memory.delete(key);
    });
    return pending;
  }

  function snapshot() {
    return view({
      showSwitch: showSwitch(),
      on: showSwitch() && on,
      notice: showSwitch() ? notice : null,
      translation: showSwitch() && on ? translation : null,
    });
  }

  async function translateCurrent() {
    const text = normalizeCaption(currentRaw);
    const my = ++token;
    if (!on || pausedNow() || !worthSending(text)) {
      clearShownIfDifferent(text);
      return;
    }
    if (!keyFilled()) {
      failCurrent(MISSING_KEY, text);
      return;
    }
    // 句子已经换了就先拿掉上一句的译文，避免贴到新的一句上。这一句本来就显示着译文时先留着。
    clearShownIfDifferent(text);
    const pending = remember(text);
    let translated;
    try {
      translated = await pending;
    } catch (error) {
      if (my !== token || !on || pausedNow()) return;
      if (!(error instanceof EngineError)) throw error;
      if (normalizeCaption(currentRaw) !== text) return;
      failCurrent(error.message, text);
      return;
    }
    if (my !== token || !on || pausedNow()) return;
    if (normalizeCaption(currentRaw) !== text) return;
    if (translated.trim() === text) {
      translation = null;
      shownFor = null;
      return;
    }
    translation = translated;
    shownFor = text;
  }

  async function press() {
    if (!showSwitch()) return snapshot();
    if (!allowed('video-subtitles')) {
      on = false;
      notice = NOT_ALLOWED;
      translation = null;
      return snapshot();
    }
    if (pausedNow()) {
      on = false;
      translation = null;
      shownFor = null;
      notice = PAUSED_NOTICE;
      return snapshot();
    }
    if (!keyFilled()) {
      on = false;
      translation = null;
      shownFor = null;
      notice = MISSING_KEY;
      return snapshot();
    }
    if (live) {
      on = false;
      notice = LIVE_NOTICE;
      translation = null;
      return snapshot();
    }
    if (on) {
      on = false;
      translation = null;
      shownFor = null;
      notice = null;
      return snapshot();
    }
    on = true;
    notice = null;
    await translateCurrent();
    return snapshot();
  }

  async function caption(text) {
    // 还是画面上这一句时不另发。改了目标语言、根地址或模型名，也要等这句消失。
    const sameLine = normalizeCaption(text) === normalizeCaption(currentRaw);
    currentRaw = text;
    if (!on || !showSwitch()) return snapshot();
    if (sameLine) return snapshot();
    await translateCurrent();
    return snapshot();
  }

  function setLiveOrPremiere(value) {
    live = Boolean(value);
    return snapshot();
  }

  function applySettings() {
    if (!showSwitch()) return snapshot();
    if (pausedNow()) {
      on = false;
      translation = null;
      shownFor = null;
      notice = PAUSED_NOTICE;
      return snapshot();
    }
    if (notice === PAUSED_NOTICE) notice = null;
    return snapshot();
  }

  // 只改播放时间或播放列表时视频标识不变，开关和这一页的状态都留着。
  function leave() {
    resetLine();
    return snapshot();
  }

  function navigate(nextUrl) {
    const previous = watchVideoId(url);
    url = nextUrl;
    if (previous !== watchVideoId(url)) resetLine();
    return snapshot();
  }

  return { press, caption, snapshot, setLiveOrPremiere, navigate, applySettings, leave };
}
