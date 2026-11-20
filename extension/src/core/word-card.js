export const WORD_CARDS = Object.freeze([
  Object.freeze({ id: 'gloss', label: '义项即译文' }),
  Object.freeze({ id: 'concise', label: '大字译文，词典在下' }),
  Object.freeze({ id: 'columns', label: '中英对照' }),
]);

export const DEFAULT_WORD_CARD = 'concise';

const POS_ALIAS = new Map([
  ['n', 'n'],
  ['noun', 'n'],
  ['v', 'v'],
  ['verb', 'v'],
  ['adj', 'adj'],
  ['adjective', 'adj'],
  ['adv', 'adv'],
  ['adverb', 'adv'],
]);

const POS_MARK = Object.freeze({ n: 'n.', v: 'v.', adj: 'adj.', adv: 'adv.' });
const SENSE_LIMIT = 4;
const GLOSS_LIMIT = 8;

export function wordCardId(value) {
  return WORD_CARDS.some((card) => card.id === value) ? value : DEFAULT_WORD_CARD;
}

export function canonicalPos(value) {
  const key = String(value ?? '').trim().toLowerCase().replace(/\.$/, '');
  return POS_ALIAS.get(key) ?? null;
}

function stripFence(text) {
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : text;
}

function lines(value) {
  const list = Array.isArray(value) ? value : [];
  return list.map((item) => String(item ?? '').trim()).filter(Boolean).slice(0, GLOSS_LIMIT);
}

function readSense(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const pos = canonicalPos(raw.pos);
  if (!pos) return null;
  const zh = lines(raw.zh ?? raw.glosses);
  const en = lines(raw.en);
  if (zh.length === 0 && en.length === 0) return null;
  return { pos, mark: POS_MARK[pos], zh, en };
}

function mergeSenses(list) {
  const order = [];
  const byPos = new Map();
  for (const raw of list) {
    const sense = readSense(raw);
    if (!sense) continue;
    const existing = byPos.get(sense.pos);
    if (!existing) {
      byPos.set(sense.pos, sense);
      order.push(sense.pos);
      continue;
    }
    existing.zh = lines([...existing.zh, ...sense.zh]);
    existing.en = lines([...existing.en, ...sense.en]);
  }
  return order.slice(0, SENSE_LIMIT).map((pos) => byPos.get(pos));
}

function entryFromValue(value) {
  if (typeof value === 'string') return { concise: value.trim(), senses: [] };
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === 'string') {
    return { concise: value[0].trim(), senses: [] };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const concise = typeof value.concise === 'string' ? value.concise.trim() : '';
  const senses = mergeSenses(Array.isArray(value.senses) ? value.senses : []);
  if (!concise && senses.length === 0) return null;
  return { concise, senses };
}

// 服务商没按词典对象回时，把一段普通译文收成简洁译文，让版式仍能画出来。
export function parseWordTranslation(content) {
  const text = stripFence(String(content ?? '').trim());
  if (!text) return null;
  try {
    return entryFromValue(JSON.parse(text));
  } catch {
    if (text.startsWith('{') || text.startsWith('[')) return null;
    return { concise: text, senses: [] };
  }
}

function sectionOf(sense) {
  const pairs = sense.zh.map((zh, index) => ({ zh, en: sense.en[index] ?? '' }));
  for (const en of sense.en.slice(sense.zh.length)) pairs.push({ zh: '', en });
  return {
    pos: sense.pos,
    mark: sense.mark,
    zh: sense.zh.join('；'),
    pairs: pairs.filter((pair) => pair.zh || pair.en),
  };
}

export function wordCardView({ card, entry, activePos } = {}) {
  const id = wordCardId(card);
  const concise = typeof entry?.concise === 'string' ? entry.concise.trim() : '';
  const senses = Array.isArray(entry?.senses) ? entry.senses : [];
  const active = senses.find((sense) => sense.pos === activePos) ?? senses[0] ?? null;
  const shown = id === 'columns' ? (active ? [active] : []) : senses;
  const sections = shown.map(sectionOf).filter((section) => section.zh || section.pairs.length);
  if (id !== 'concise' && sections.length === 0 && concise) {
    sections.push({ pos: null, mark: '', zh: concise, pairs: [{ zh: concise, en: '' }] });
  }
  return {
    card: id,
    wide: id === 'columns',
    choices: senses.map((sense) => ({ pos: sense.pos, mark: sense.mark })),
    activePos: id === 'columns' ? (active?.pos ?? null) : null,
    concise,
    showHero: id === 'concise',
    showCaption: id === 'columns' && concise.length > 0,
    sections,
  };
}

export function wordTranslationText(view) {
  if (!view) return '';
  if (view.card === 'concise') return view.concise;
  const glosses = view.sections.map((section) => section.zh).filter(Boolean);
  return glosses.join('\n') || view.concise;
}
