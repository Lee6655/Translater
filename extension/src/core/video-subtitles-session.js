import { EngineError, countMismatchError, noReplyError } from './engine.js';
import { PAUSED_NOTICE, isPausedAt } from './pause.js';
import { isAllowed } from './paywall.js';
import { videoSubtitleFontSize } from './settings.js';

const NOT_ALLOWED = '视频字幕暂未开放。';
const LIVE_NOTICE = '这支正在直播或首播，这一期不做视频字幕。';
const MISSING_KEY = '还没有填写密钥，请先在设置里填写密钥。';
const DIGITS_ONLY = /^\p{Nd}+$/u;

function view({ showSwitch = false, on = false, notice = null, translation = null } = {}) {
  return { showSwitch, on, notice, translation };
}

// 桌面版观看页才有视频标识。Shorts、嵌入、移动站和 youtu.be 短链都不是。
export function watchVideoId(pageUrl) {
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
  // 纯数字只认数字本身。时刻、日期和标点不是数字；一个标点已经被「短于 2 个字符」挡住。
  return [...text].length >= 2 && !DIGITS_ONLY.test(text);
}

// 内容脚本只拿这些事实。密钥留在后台，这里只有「填了没有」。
export function videoSubtitleFacts(settings) {
  return {
    hasKey: Boolean(settings.apiKey?.trim()),
    webTargetLanguage: settings.webTargetLanguage,
    baseUrl: settings.baseUrl,
    model: settings.model,
    pausedHosts: settings.pausedHosts ?? [],
    videoSubtitleFontSize: videoSubtitleFontSize(settings.videoSubtitleFontSize),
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
  let shownCaption = null;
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
    shownCaption = null;
    memory.clear();
  }

  // hasKey 为 null：后台没交回设置事实，不知道填没填，不能说成没填。
  function keyNotice() {
    if (settings.hasKey === null) return noReplyError().message;
    const filled = typeof settings.hasKey === 'boolean' ? settings.hasKey : Boolean(settings.apiKey?.trim());
    return filled ? null : MISSING_KEY;
  }

  function clearShownIfDifferent(text) {
    if (shownCaption === text) return;
    translation = null;
    shownCaption = null;
  }

  function failCurrent(message, text) {
    on = false;
    notice = message;
    if (shownCaption !== text) {
      translation = null;
      shownCaption = null;
    }
  }

  function stop(nextNotice) {
    on = false;
    translation = null;
    shownCaption = null;
    notice = nextNotice;
  }

  function stillCurrent(requestId, text) {
    return requestId === token && on && !pausedNow() && normalizeCaption(currentRaw) === text;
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
    const requestId = ++token;
    if (!on || pausedNow() || !worthSending(text)) {
      clearShownIfDifferent(text);
      return;
    }
    const keyProblem = keyNotice();
    if (keyProblem) {
      failCurrent(keyProblem, text);
      return;
    }
    // 句子已经换了就先拿掉上一句的译文，避免贴到新的一句上。这一句本来就显示着译文时先留着。
    clearShownIfDifferent(text);
    const pending = remember(text);
    let translated;
    try {
      translated = await pending;
    } catch (error) {
      if (!stillCurrent(requestId, text)) return;
      if (!(error instanceof EngineError)) throw error;
      failCurrent(error.message, text);
      return;
    }
    if (!stillCurrent(requestId, text)) return;
    if (translated.trim() === text) {
      translation = null;
      shownCaption = null;
      return;
    }
    translation = translated;
    shownCaption = text;
  }

  async function press() {
    if (!showSwitch()) return snapshot();
    if (!allowed('video-subtitles')) {
      stop(NOT_ALLOWED);
      return snapshot();
    }
    if (pausedNow()) {
      stop(PAUSED_NOTICE);
      return snapshot();
    }
    const keyProblem = keyNotice();
    if (keyProblem) {
      stop(keyProblem);
      return snapshot();
    }
    if (live) {
      stop(LIVE_NOTICE);
      return snapshot();
    }
    if (on) {
      stop(null);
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
      stop(PAUSED_NOTICE);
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
