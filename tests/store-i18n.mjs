// Shared language helpers for store screenshots and the promo video.
// The UI translates English source strings through lib/locales.ts, so scripts use the same
// table to find controls by their localized accessible names.
import { messages } from '../lib/locales.ts';

export const LANGS = ['en', 'uk', 'pl'];
export const BROWSER_LOCALE = { en: 'en-US', uk: 'uk-UA', pl: 'pl-PL' };

export function parseLang(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--lang');
  const lang = i >= 0 ? argv[i + 1] : 'en';
  if (!LANGS.includes(lang)) throw new Error(`Unknown --lang ${lang}; use ${LANGS.join(', ')}`);
  return lang;
}

/** Same lookup as lib/i18n.ts t(), for a fixed language. */
export function translator(lang) {
  return (source, values = []) => {
    const entry = Object.hasOwn(messages, source) ? messages[source] : undefined;
    const text = lang === 'en' || !entry ? source : entry[lang === 'uk' ? 0 : 1];
    return text.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? `{${i}}`));
  };
}

/** Escapes a translated template and turns {n} into a wildcard, for getByRole name regexes. */
export function templateRegex(text) {
  return new RegExp(
    '^' +
      text
        .split(/\{\d+\}/)
        .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('.+?'),
  );
}

// Demo data is user content, so it is written per language rather than translated by the UI.
const DEMO = {
  en: {
    workspace: 'Product launch',
    personal: 'Personal',
    study: 'Study · TypeScript',
    research: 'Research',
    design: 'Design system',
    build: 'Build',
    launch: 'Launch checklist',
    competitors: 'Competitors',
    interviews: 'User interviews — synthesis',
    survey: 'Survey results Q3',
    comparison: 'Feature comparison',
    pricing: 'Pricing pages',
    tokens: 'Tokens & typography',
    pipeline: 'Release pipeline',
    listing: 'Store listing draft',
    press: 'Press kit',
    announcement: 'Launch announcement',
    visuals: 'Launch visuals – Figma',
    inProgress: 'In progress',
    waiting: 'Waiting',
    done: 'Done',
    bmDev: 'Development',
    bmTools: 'Tools',
    bmDesign: 'Design inspiration',
    bmRead: 'Read later',
    bmOld: 'Old blog post',
    inbox: 'Inbox',
    calendar: 'Calendar',
    search: 'launch',
  },
  uk: {
    workspace: 'Запуск продукту',
    personal: 'Особисте',
    study: 'Навчання · TypeScript',
    research: 'Дослідження',
    design: 'Дизайн-система',
    build: 'Розробка',
    launch: 'Чекліст запуску',
    competitors: 'Конкуренти',
    interviews: 'Інтерв’ю з користувачами — висновки',
    survey: 'Результати опитування Q3',
    comparison: 'Порівняння функцій',
    pricing: 'Сторінки цін',
    tokens: 'Токени й типографіка',
    pipeline: 'Пайплайн релізу',
    listing: 'Чернетка опису в магазині',
    press: 'Прес-кит',
    announcement: 'Анонс запуску',
    visuals: 'Візуали запуску – Figma',
    inProgress: 'У роботі',
    waiting: 'Очікує',
    done: 'Готово',
    bmDev: 'Розробка',
    bmTools: 'Інструменти',
    bmDesign: 'Натхнення для дизайну',
    bmRead: 'Прочитати пізніше',
    bmOld: 'Старий допис у блозі',
    inbox: 'Вхідні',
    calendar: 'Календар',
    search: 'запуск',
  },
  pl: {
    workspace: 'Premiera produktu',
    personal: 'Prywatne',
    study: 'Nauka · TypeScript',
    research: 'Badania',
    design: 'System projektowy',
    build: 'Budowa',
    launch: 'Lista startowa',
    competitors: 'Konkurencja',
    interviews: 'Wywiady z użytkownikami — wnioski',
    survey: 'Wyniki ankiety Q3',
    comparison: 'Porównanie funkcji',
    pricing: 'Strony z cennikami',
    tokens: 'Tokeny i typografia',
    pipeline: 'Pipeline wydania',
    listing: 'Szkic opisu w sklepie',
    press: 'Materiały prasowe',
    announcement: 'Ogłoszenie premiery',
    visuals: 'Grafiki premiery – Figma',
    inProgress: 'W toku',
    waiting: 'Czeka',
    done: 'Gotowe',
    bmDev: 'Programowanie',
    bmTools: 'Narzędzia',
    bmDesign: 'Inspiracje projektowe',
    bmRead: 'Do przeczytania',
    bmOld: 'Stary wpis na blogu',
    inbox: 'Odebrane',
    calendar: 'Kalendarz',
    search: 'premier',
  },
};

export const demo = (lang) => DEMO[lang];
