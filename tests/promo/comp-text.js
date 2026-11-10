// On-screen text for the promo composition, per listing language. comp.js picks window.LANG.
// "*word*" segments are accent-coloured; "\n" breaks the line (in the 16x9 format, lines marked
// as "vertical only" below are joined with a space).
window.PROMO_TEXT = {
  en: {
    tabsOpen: 'tabs open',
    familiar: 'Sound familiar?',
    tagline: 'Your tabs, finally in one place.',
    // Intro chaos pills, in the same order as the colour/letter list in comp.js.
    pills: ['Inbox (214)', 'Q3 report — final_v7', 'How to center a div', 'Sprint board', 'Pricing — Notion', 'Pull request #482', 'Flight options', 'Standup notes', 'Launch visuals', 'Design tokens', 'Hacker News', 'Weather', 'Calendar', 'Read later', 'Recipe: ramen', 'Untitled', 'React docs', 'Invoice #2291', 'Survey results', 'Team offsite', 'MDN — CSS grid', 'Podcast', 'Release notes', 'Customer call', 'Wikipedia', 'Moodboard', 'Budget 2027', 'Bug #1043', 'Video draft', 'Store listing', 'Gift ideas', 'Analytics', 'Onboarding', 'Tickets'],
    // Browser mock tab strip.
    winTabs: ['Product brief — Docs', 'Sprint board', 'Inbox (214)', 'Launch visuals', 'Pull request #482', 'Pricing pages', 'Survey results', 'React docs', 'Release notes', 'Calendar', 'Analytics', 'Moodboard', 'Weather', 'Tickets'],
    meet: 'Meet Side Buddy',
    browserH: 'All your tabs.\n*One side panel.*', // vertical only line break
    scenes: {
      tree: ['Nested workspaces', 'Every project,\n*in its place.*', 'Workspaces, folders and subfolders — with statuses, notes and favorites.'],
      saveclose: ['Save & close', 'Close tabs.\n*Keep the work.*', 'Every closed tab stays in its folder as a saved link.'],
      drag: ['Drag & drop', 'Drag. Drop.\n*Sorted.*', 'Move tabs between folders, windows and workspaces.'],
      pinned: ['Pinned grid', 'Pin a whole\n*project.*', 'Pinned folders live in the grid and open right into their tabs.'],
      search: ['Search · Alt+Shift+K', 'Find anything.\n*Instantly.*', 'Tabs, saved links, folders and bookmarks — typo-tolerant.'],
      bookmarks: ['Bookmark manager', 'Bookmarks,\n*finally tidy.*', 'Browse, edit and drag your Chrome bookmarks in the sidebar.'],
      tracker: ['Activity tracker · opt-in', 'See where\nyour *day* went.', 'Local-only time per site, folder and project.'],
      themes: ['20+ themes · any accent', 'Make it\n*yours.*', 'Dark, light and AMOLED themes in English, Ukrainian and Polish.'],
    },
    privacy: ['Local-first.', 'No account.', 'No *telemetry.*'],
    privacyNote: 'Your library stays in your browser.\nAI and sync only if you turn them on.', // vertical only line break
    outroTag: 'Organize once. *Close the clutter.*',
    outroMeta: 'Free · Open source · Chrome 116+',
  },
  uk: {
    tabsOpen: 'відкритих вкладок',
    familiar: 'Знайомо?',
    tagline: 'Усі вкладки нарешті в одному місці.',
    pills: ['Вхідні (214)', 'Звіт Q3 — final_v7', 'Як відцентрувати div', 'Дошка спринту', 'Ціни — Notion', 'Pull request #482', 'Варіанти перельоту', 'Нотатки стендапу', 'Візуали запуску', 'Дизайн-токени', 'Hacker News', 'Погода', 'Календар', 'Прочитати пізніше', 'Рецепт: рамен', 'Без назви', 'Документація React', 'Рахунок #2291', 'Результати опитування', 'Виїзд команди', 'MDN — CSS grid', 'Подкаст', 'Нотатки релізу', 'Дзвінок з клієнтом', 'Вікіпедія', 'Мудборд', 'Бюджет 2027', 'Баг #1043', 'Чернетка відео', 'Опис у магазині', 'Ідеї подарунків', 'Аналітика', 'Онбординг', 'Тікети'],
    winTabs: ['Бриф продукту — Docs', 'Дошка спринту', 'Вхідні (214)', 'Візуали запуску', 'Pull request #482', 'Сторінки цін', 'Результати опитування', 'Документація React', 'Нотатки релізу', 'Календар', 'Аналітика', 'Мудборд', 'Погода', 'Тікети'],
    meet: 'Знайомтеся: Side Buddy',
    browserH: 'Усі вкладки.\n*Одна бічна панель.*',
    scenes: {
      tree: ['Вкладені простори', 'Кожен проєкт —\n*на своєму місці.*', 'Простори, теки й підтеки — зі статусами, нотатками та обраним.'],
      saveclose: ['Зберегти й закрити', 'Закривайте вкладки.\n*Робота лишається.*', 'Кожна закрита вкладка лишається в теці як збережене посилання.'],
      drag: ['Перетягування', 'Перетягніть.\n*Готово.*', 'Переносьте вкладки між теками, вікнами й просторами.'],
      pinned: ['Сітка закріплених', 'Закріпіть\n*цілий проєкт.*', 'Закріплені теки живуть у сітці й відкриваються одразу у свої вкладки.'],
      search: ['Пошук · Alt+Shift+K', 'Знайдіть усе.\n*Миттєво.*', 'Вкладки, збережені посилання, теки й закладки — навіть з одруківками.'],
      bookmarks: ['Менеджер закладок', 'Закладки\n*нарешті в порядку.*', 'Переглядайте, редагуйте й перетягуйте закладки Chrome у бічній панелі.'],
      tracker: ['Облік активності · за бажанням', 'Куди подівся\nваш *день.*', 'Локальний облік часу за сайтами, теками й проєктами.'],
      themes: ['20+ тем · будь-який акцент', 'Налаштуйте\n*під себе.*', 'Темні, світлі й AMOLED-теми українською, англійською та польською.'],
    },
    privacy: ['Локально.', 'Без акаунта.', 'Без *телеметрії.*'],
    privacyNote: 'Ваша бібліотека лишається в браузері.\nШІ й синхронізація — лише якщо ви їх увімкнете.',
    outroTag: 'Упорядкуйте раз. *Закрийте хаос.*',
    outroMeta: 'Безкоштовно · Відкритий код · Chrome 116+',
  },
  pl: {
    tabsOpen: 'otwartych kart',
    familiar: 'Brzmi znajomo?',
    tagline: 'Wszystkie karty wreszcie w jednym miejscu.',
    pills: ['Odebrane (214)', 'Raport Q3 — final_v7', 'Jak wyśrodkować diva', 'Tablica sprintu', 'Cennik — Notion', 'Pull request #482', 'Opcje lotów', 'Notatki ze standupu', 'Grafiki premiery', 'Tokeny projektowe', 'Hacker News', 'Pogoda', 'Kalendarz', 'Do przeczytania', 'Przepis: ramen', 'Bez tytułu', 'Dokumentacja React', 'Faktura #2291', 'Wyniki ankiety', 'Wyjazd zespołu', 'MDN — CSS grid', 'Podcast', 'Informacje o wydaniu', 'Rozmowa z klientem', 'Wikipedia', 'Moodboard', 'Budżet 2027', 'Błąd #1043', 'Szkic wideo', 'Opis w sklepie', 'Pomysły na prezent', 'Analityka', 'Onboarding', 'Zgłoszenia'],
    winTabs: ['Brief produktu — Docs', 'Tablica sprintu', 'Odebrane (214)', 'Grafiki premiery', 'Pull request #482', 'Strony z cennikami', 'Wyniki ankiety', 'Dokumentacja React', 'Informacje o wydaniu', 'Kalendarz', 'Analityka', 'Moodboard', 'Pogoda', 'Zgłoszenia'],
    meet: 'Poznaj Side Buddy',
    browserH: 'Wszystkie karty.\n*Jeden panel boczny.*',
    scenes: {
      tree: ['Zagnieżdżone obszary', 'Każdy projekt\n*na swoim miejscu.*', 'Obszary, foldery i podfoldery — ze statusami, notatkami i ulubionymi.'],
      saveclose: ['Zapisz i zamknij', 'Zamykaj karty.\n*Praca zostaje.*', 'Każda zamknięta karta zostaje w folderze jako zapisany link.'],
      drag: ['Przeciągnij i upuść', 'Przeciągnij. Upuść.\n*Gotowe.*', 'Przenoś karty między folderami, oknami i obszarami.'],
      pinned: ['Siatka przypiętych', 'Przypnij\n*cały projekt.*', 'Przypięte foldery są w siatce i otwierają się prosto w swoje karty.'],
      search: ['Szukaj · Alt+Shift+K', 'Znajdź wszystko.\n*Od razu.*', 'Karty, zapisane linki, foldery i zakładki — nawet z literówkami.'],
      bookmarks: ['Menedżer zakładek', 'Zakładki\n*wreszcie w porządku.*', 'Przeglądaj, edytuj i przeciągaj zakładki Chrome w panelu bocznym.'],
      tracker: ['Rejestr aktywności · opcjonalnie', 'Zobacz, gdzie\nminął *Twój dzień.*', 'Lokalny pomiar czasu na stronach, w folderach i projektach.'],
      themes: ['20+ motywów · dowolny akcent', 'Dopasuj\n*do siebie.*', 'Ciemne, jasne i AMOLED — po polsku, angielsku i ukraińsku.'],
    },
    privacy: ['Lokalnie.', 'Bez konta.', 'Bez *telemetrii.*'],
    privacyNote: 'Twoja biblioteka zostaje w przeglądarce.\nAI i synchronizacja tylko po włączeniu.',
    outroTag: 'Uporządkuj raz. *Zamknij bałagan.*',
    outroMeta: 'Za darmo · Open source · Chrome 116+',
  },
};
