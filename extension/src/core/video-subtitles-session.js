import { isAllowed } from './paywall.js';

const NOT_ALLOWED = '视频字幕暂未开放。';
const LIVE_NOTICE = '这支正在直播或首播，这一期不做视频字幕。';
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
  let token = 0;

  const showSwitch = () => watchVideoId(url) != null;

  function resetLine() {
    on = false;
    notice = null;
    translation = null;
    currentRaw = null;
    token += 1;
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
    translation = null;
    if (!on || !worthSending(text)) return;
    const [translated] = await engine.translate([text], settings.webTargetLanguage);
    if (my !== token || !on) return;
    if (normalizeCaption(currentRaw) !== text) return;
    translation = translated;
  }

  async function press() {
    if (!showSwitch()) return snapshot();
    if (!allowed('video-subtitles')) {
      on = false;
      notice = NOT_ALLOWED;
      translation = null;
      return snapshot();
    }
    if (live) {
      on = false;
      notice = LIVE_NOTICE;
      translation = null;
      return snapshot();
    }
    on = true;
    notice = null;
    await translateCurrent();
    return snapshot();
  }

  async function caption(text) {
    currentRaw = text;
    if (!on || !showSwitch()) return snapshot();
    await translateCurrent();
    return snapshot();
  }

  function setLiveOrPremiere(value) {
    live = Boolean(value);
    return snapshot();
  }

  // 只改播放时间或播放列表时视频标识不变，开关和这一页的状态都留着。
  function navigate(nextUrl) {
    const previous = watchVideoId(url);
    url = nextUrl;
    if (previous !== watchVideoId(url)) resetLine();
    return snapshot();
  }

  return { press, caption, snapshot, setLiveOrPremiere, navigate };
}
