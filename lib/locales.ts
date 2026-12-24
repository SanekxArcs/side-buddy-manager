// English keys remain stable across languages. Names, URLs and user-defined statuses are data.
const rows = `
Manage workspaces|Керувати просторами|Zarządzaj obszarami
Add, reorder, merge or delete workspaces in Settings.|Додавайте, впорядковуйте, об’єднуйте чи видаляйте простори в налаштуваннях.|Dodawaj, porządkuj, scalaj lub usuwaj obszary w ustawieniach.
Delete workspace|Видалити простір|Usuń obszar
Restored in “{0}”.|Відновлено в «{0}».|Przywrócono w „{0}”.
Copy restored as “{0}”.|Копію відновлено як «{0}».|Kopię przywrócono jako „{0}”.
restored|відновлено|przywrócono
Copies restored: {0}|Відновлено копій: {0}|Przywrócone kopie: {0}
Rule turned on.|Правило увімкнено.|Reguła włączona.
Rule turned off.|Правило вимкнено.|Reguła wyłączona.
Dictation needs Gemini to turn speech into a task.|Диктування потребує Gemini, щоб перетворити мовлення на завдання.|Dyktowanie wymaga Gemini, aby zamienić mowę w zadanie.
The recap is written by Gemini and needs a key.|Підсумок пише Gemini, для цього потрібен ключ.|Podsumowanie pisze Gemini, do tego potrzebny jest klucz.
Merged.|Об’єднано.|Scalono.
Workspace color|Колір простору|Kolor obszaru
Workspace color {0}|Колір простору: {0}|Kolor obszaru: {0}
{0} folders · {1} tabs · {2} open|Тек: {0} · вкладок: {1} · відкритих: {2}|Foldery: {0} · karty: {1} · otwarte: {2}
Workspace management|Керування просторами|Zarządzanie obszarami
A workspace is a separate set of folders, saved links and pinned tabs. {0} is the main workspace: it always stays, and a deleted workspace can hand everything over to it.|Простір — це окремий набір тек, збережених посилань і закріплених вкладок. {0} — головний простір: він лишається завжди, і видалений простір може передати йому все своє.|Obszar to osobny zestaw folderów, zapisanych linków i przypiętych kart. {0} to główny obszar: zostaje zawsze, a usuwany obszar może przekazać mu całą zawartość.
Open the panel in|Відкривати панель у|Otwieraj panel w
The last used workspace|Останньому використаному просторі|Ostatnio używanym obszarze
The panel remembers the workspace you used last, or always opens the one you choose here.|Панель пам’ятає останній простір або завжди відкриває той, що ви оберете тут.|Panel pamięta ostatnio używany obszar albo zawsze otwiera ten, który wybierzesz tutaj.
New tabs join the current workspace|Нові вкладки — у поточний простір|Nowe karty trafiają do bieżącego obszaru
A new tab opened outside any folder lands in the workspace shown in the panel. Off: it always lands in {0}.|Нова вкладка поза будь-якою текою потрапляє в простір, відкритий у панелі. Вимкнено: завжди потрапляє в {0}.|Nowa karta otwarta poza folderem trafia do obszaru widocznego w panelu. Wyłączone: zawsze trafia do {0}.
Follow the active tab to other workspaces|Переходити за активною вкладкою в інші простори|Podążaj za aktywną kartą do innych obszarów
On: switching to a Chrome tab saved in another workspace opens that workspace in the panel. Off: the panel stays in the workspace you chose.|Увімкнено: перехід на вкладку Chrome з іншого простору відкриває цей простір у панелі. Вимкнено: панель лишається в обраному вами просторі.|Włączone: przejście do karty Chrome z innego obszaru otwiera ten obszar w panelu. Wyłączone: panel zostaje w wybranym obszarze.
Workspace name|Назва простору|Nazwa obszaru
Add workspace|Додати простір|Dodaj obszar
Main|Головний|Główny
Current|Поточний|Bieżący
Move workspace {0} up|Перемістити простір {0} вгору|Przenieś obszar {0} w górę
Move workspace {0} down|Перемістити простір {0} вниз|Przenieś obszar {0} w dół
Show in the panel|Показати в панелі|Pokaż w panelu
Show workspace {0} in the panel|Показати простір {0} у панелі|Pokaż obszar {0} w panelu
Edit workspace {0}|Редагувати простір {0}|Edytuj obszar {0}
Delete or merge|Видалити чи об’єднати|Usuń lub scal
Delete or merge workspace {0}|Видалити чи об’єднати простір {0}|Usuń lub scal obszar {0}
This workspace is empty.|Цей простір порожній.|Ten obszar jest pusty.
Where should its folders and tabs go?|Куди перемістити його теки й вкладки?|Gdzie przenieść jego foldery i karty?
Move its folders and tabs to|Перемістити його теки й вкладки до|Przenieś jego foldery i karty do
Merge into {0}|Об’єднати з «{0}»|Scal z „{0}”
Delete them too|Видалити їх теж|Usuń je również
Everything moves over, open tabs stay open. Undo puts it back.|Усе переїде, відкриті вкладки лишаться відкритими. Скасування все поверне.|Wszystko zostanie przeniesione, otwarte karty zostaną otwarte. Cofnij przywróci stan.
Open tabs inside close; saved links go to Recently removed. Undo restores the tree, but closed Chrome tabs stay closed.|Відкриті вкладки всередині закриються, збережені посилання підуть у «Нещодавно видалені». Скасування поверне все в дерево, але закритих вкладок Chrome не відкриє.|Otwarte karty w środku zostaną zamknięte, zapisane linki trafią do „Ostatnio usuniętych”. Cofnij przywróci drzewo, ale nie otworzy zamkniętych kart Chrome.
Merge and delete|Об’єднати й видалити|Scal i usuń
Keep a single workspace|Лишити один простір|Zostaw jeden obszar
Merges every other workspace into {0}. Folders, saved links and open tabs move there; nothing is deleted, and Undo puts the workspaces back.|Об’єднує всі інші простори з {0}. Теки, збережені посилання й відкриті вкладки переїдуть туди; нічого не видаляється, а скасування поверне простори.|Scala wszystkie inne obszary z {0}. Foldery, zapisane linki i otwarte karty zostaną tam przeniesione; nic nie jest usuwane, a Cofnij przywróci obszary.
Merge {0} workspaces|Об’єднати простори ({0})|Scal obszary ({0})
Merge all into {0}|Об’єднати все з «{0}»|Scal wszystko z „{0}”
Could not create the workspace. Try again.|Не вдалося створити простір. Спробуйте ще раз.|Nie udało się utworzyć obszaru. Spróbuj ponownie.
Choose workspaces to remove.|Оберіть простори для видалення.|Wybierz obszary do usunięcia.
Choose a workspace that stays.|Оберіть простір, який залишиться.|Wybierz obszar, który zostaje.
This workspace no longer exists.|Цього простору більше не існує.|Ten obszar już nie istnieje.
Privacy policy|Політика приватності|Polityka prywatności
How your data is handled|Як обробляються ваші дані|Jak przetwarzamy Twoje dane
AI sends titles, URLs, folder metadata and your request to Google Gemini. Search can include up to 2,000 selected-source items. Recaps send reviewed activity data. If automatic bookmark filing is enabled, new bookmarks can trigger AI requests without another prompt. Page bodies, cookies and passwords are not sent to Gemini.|ШІ надсилає назви, URL, метадані тек і ваш запит до Google Gemini. Пошук може включати до 2000 елементів вибраного джерела. Підсумки надсилають переглянуті дані активності. Увімкнене автоматичне впорядкування закладок може запускати ШІ без додаткового запиту. Вміст сторінок, cookies і паролі не надсилаються Gemini.|AI wysyła tytuły, URL, metadane folderów i zapytanie do Google Gemini. Wyszukiwanie może obejmować do 2000 elementów wybranego źródła. Podsumowania wysyłają przejrzane dane aktywności. Włączone automatyczne porządkowanie zakładek może uruchamiać AI bez dodatkowego pytania. Treść stron, pliki cookie i hasła nie trafiają do Gemini.
Only bookmarks saved to a default location are eligible; a folder you choose is respected. With a Gemini key, Gemini chooses the destination; without a key, local domain matching is used. Imports and manual moves are skipped. Filing history provides Undo.|Обробляються лише закладки, збережені в типовому місці; вибрана вами тека зберігається. З ключем Gemini теку вибирає ШІ, без ключа — локальне зіставлення доменів. Імпорт і ручні переміщення пропускаються. Історія містить скасування.|Dotyczy zakładek zapisanych w domyślnej lokalizacji; wybrany ręcznie folder jest zachowany. Z kluczem Gemini folder wybiera AI, bez klucza działa lokalne dopasowanie domen. Import i ręczne przenoszenie są pomijane. Historia pozwala cofnąć zmianę.
New bookmarks move to a fitting folder by themselves. With a Gemini key, each bookmark’s title, URL and your folder list are sent to Google without asking. Off by default.|Нові закладки самі переміщуються до відповідної теки. Якщо додано ключ Gemini, назва, адреса й список тек надсилаються Google без окремого запиту. Типово вимкнено.|Nowe zakładki same trafiają do pasującego folderu. Z kluczem Gemini tytuł, adres i lista folderów są wysyłane do Google bez pytania. Domyślnie wyłączone.
Edit pinned layout|Редагувати розкладку закріплених|Edytuj układ przypiętych
Done|Готово|Gotowe
Unpin {0}|Відкріпити {0}|Odepnij {0}
Resize {0}|Змінити розмір {0}|Zmień rozmiar {0}
Drag to resize · arrow keys change size|Тягніть, щоб змінити розмір · стрілки змінюють розмір|Przeciągnij, aby zmienić rozmiar · strzałki zmieniają rozmiar
Pinned grid layout|Розкладка сітки закріплених|Układ siatki przypiętych
Square|Квадратні|Kwadratowe
Drag a tile onto another to swap them. Drag the corner to resize.|Перетягніть плитку на іншу, щоб поміняти їх місцями. Тягніть за кут, щоб змінити розмір.|Przeciągnij kafelek na inny, aby zamienić je miejscami. Przeciągnij róg, aby zmienić rozmiar.
Open pinned folder {0}|Відкрити закріплену теку {0}|Otwórz przypięty folder {0}
Pinned folder {0}|Закріплена тека {0}|Przypięty folder {0}
Back to {0}|Назад до {0}|Wróć do {0}
Back to pinned tabs|Назад до закріплених вкладок|Wróć do przypiętych kart
Back|Назад|Wstecz
Folder path|Шлях до теки|Ścieżka folderu
This folder is empty. Move tabs here from the list below.|Тека порожня. Перемістіть сюди вкладки зі списку нижче.|Folder jest pusty. Przenieś tu karty z listy poniżej.
A pinned folder sits in the pinned grid and opens into its tabs.|Закріплена тека стоїть у сітці закріплених і відкривається у свої вкладки.|Przypięty folder stoi w siatce przypiętych i otwiera się w swoje karty.
Pin folder|Закріпити теку|Przypnij folder
Unpin folder|Відкріпити теку|Odepnij folder
Show workspace picker|Показувати вибір простору|Pokazuj wybór obszaru
Display the workspace selector row at the top of the panel. Turn off to hide it and use a single workspace.|Показувати рядок вибору простору вгорі панелі. Вимкніть, щоб приховати його й працювати в одному просторі.|Wyświetlaj wiersz wyboru obszaru u góry panelu. Wyłącz, aby go ukryć i korzystać z jednego obszaru.
Open saved tab|Відкрити збережену вкладку|Otwórz zapisaną kartę
Open · window {0}|Відкрита · вікно {0}|Otwarta · okno {0}
Saved · click to reopen|Збережена · натисніть, щоб відкрити|Zapisana · kliknij, aby otworzyć
Saved tab|Збережена вкладка|Zapisana karta
Map controls|Керування картою|Sterowanie mapą
Zoom in|Збільшити масштаб|Przybliż
Zoom out|Зменшити масштаб|Oddal
Reset map view|Початковий вигляд карти|Przywróć widok mapy
Copy to clipboard|Копіювати в буфер обміну|Kopiuj do schowka
No activity recorded today.|За сьогодні ще немає записаної активності.|Brak zapisanej aktywności z dzisiaj.
Today’s activity copied.|Активність за сьогодні скопійовано.|Skopiowano dzisiejszą aktywność.
Could not copy. Please try again.|Не вдалося скопіювати. Спробуйте ще раз.|Nie udało się skopiować. Spróbuj ponownie.
Copies today’s sites and visit time ranges as plain text for Claude. Includes the current visit. No page titles, full URLs, settings or AI recaps.|Копіює сайти й часові проміжки відвідувань за сьогодні як текст для Claude, включно з поточним відвідуванням. Без назв сторінок, повних URL, налаштувань та ШІ-підсумків.|Kopiuje dzisiejsze witryny i przedziały czasowe wizyt jako tekst dla Claude, w tym bieżącą wizytę. Bez tytułów stron, pełnych adresów URL, ustawień i podsumowań AI.
Always show Close button|Завжди показувати кнопку закриття|Zawsze pokazuj przycisk zamykania
Show Close beside Save & Close. When off, hold Save & Close for 1.5 seconds to close without saving.|Показувати «Закрити» поруч із «Зберегти й закрити». Коли вимкнено, утримуйте «Зберегти й закрити» 1,5 секунди, щоб закрити без збереження.|Pokaż Zamknij obok Zapisz i zamknij. Gdy wyłączone, przytrzymaj Zapisz i zamknij przez 1,5 sekundy, aby zamknąć bez zapisywania.
Close without saving {0}|Закрити без збереження {0}|Zamknij bez zapisywania {0}
Close without saving|Закрити без збереження|Zamknij bez zapisywania
Save & close · hold 1.5 seconds to close without saving|Зберегти й закрити · утримуйте 1,5 секунди, щоб закрити без збереження|Zapisz i zamknij · przytrzymaj 1,5 sekundy, aby zamknąć bez zapisywania
Selected bookmarks|Вибрані закладки|Wybrane zakładki
All bookmarks|Усі закладки|Wszystkie zakładki
AI sort {0}|Упорядкувати {0} за допомогою ШІ|Uporządkuj {0} z AI
AI sort this bookmark|Упорядкувати з ШІ|Uporządkuj z AI
Reviewed {0} of {1}|Переглянуто {0} із {1}|Przejrzano {0} z {1}
{0} bookmarks, including subfolders. Review suggested destinations before applying.|Закладок: {0}, включно з підтеками. Перегляньте запропоновані теки перед застосуванням.|Zakładki: {0}, w tym podfoldery. Sprawdź proponowane miejsca przed zastosowaniem.
What do you want to achieve? (optional)|Чого ви хочете досягти? (необов’язково)|Co chcesz osiągnąć? (opcjonalnie)
For example: group tutorials by topic and separate work from personal reading.|Наприклад: згрупуйте уроки за темами та відокремте роботу від особистого читання.|Na przykład: pogrupuj poradniki tematycznie i oddziel pracę od lektur osobistych.
AI can suggest existing or new folders across your library. Titles, links and your note are sent to Gemini.|ШІ може запропонувати наявні або нові теки в усій бібліотеці. Назви, посилання та ваше побажання надсилаються Gemini.|AI może zaproponować istniejące lub nowe foldery w całej bibliotece. Tytuły, linki i Twoja uwaga są wysyłane do Gemini.
Suggest organization|Запропонувати впорядкування|Zaproponuj uporządkowanie
Page snapshots|Знімки сторінок|Migawki stron
Page snapshot|Знімок сторінки|Migawka strony
Snapshots for {0}|Знімки для {0}|Migawki: {0}
All saved snapshots|Усі збережені знімки|Wszystkie zapisane migawki
Snapshot format|Формат знімка|Format migawki
HTML archive (MHTML)|HTML-архів (MHTML)|Archiwum HTML (MHTML)
Page and loaded resources in one file. Best for offline reading.|Сторінка та завантажені ресурси в одному файлі. Найкраще для читання офлайн.|Strona i załadowane zasoby w jednym pliku. Najlepsze do czytania offline.
Full-page screenshot (PNG)|Знімок усієї сторінки (PNG)|Zrzut całej strony (PNG)
A full-height image of the loaded page.|Зображення завантаженої сторінки на всю висоту.|Obraz załadowanej strony na pełną wysokość.
PDF document|Документ PDF|Dokument PDF
Printable pages with selectable text, using the site’s print layout.|Сторінки для друку з текстом, який можна виділяти, у друкованому оформленні сайту.|Strony do druku z zaznaczalnym tekstem w układzie wydruku witryny.
Opens a temporary tab and captures the loaded page. Chrome shows a capture banner. Login walls, unloaded content and video may not be preserved.|Відкриває тимчасову вкладку й зберігає завантажену сторінку. Chrome показує службову смугу захоплення. Вміст за авторизацією, незавантажені елементи та відео можуть не зберегтися.|Otwiera tymczasową kartę i zapisuje załadowaną stronę. Chrome pokazuje pasek przechwytywania. Treści wymagające logowania, niezaładowane elementy i filmy mogą nie zostać zachowane.
Capturing page…|Зберігаємо сторінку…|Zapisywanie strony…
Create snapshot|Створити знімок|Utwórz migawkę
Snapshot saved.|Знімок збережено.|Migawka zapisana.
Stored on this device, separately from bookmarks and regular backups. Download copies to keep them after uninstalling the extension.|Зберігаються на цьому пристрої, окремо від закладок і звичайних резервних копій. Завантажте копії, щоб зберегти їх після видалення розширення.|Przechowywane na tym urządzeniu, oddzielnie od zakładek i zwykłych kopii zapasowych. Pobierz kopie, aby zachować je po odinstalowaniu rozszerzenia.
Saved snapshots|Збережені знімки|Zapisane migawki
No snapshots yet.|Знімків поки немає.|Nie ma jeszcze migawek.
View snapshot|Переглянути знімок|Zobacz migawkę
Delete snapshot|Видалити знімок|Usuń migawkę
Delete snapshot?|Видалити знімок?|Usunąć migawkę?
This removes the local copy permanently. The bookmark is kept.|Локальну копію буде видалено назавжди. Закладка залишиться.|Kopia lokalna zostanie trwale usunięta. Zakładka pozostanie.
Snapshot not found. It may have been deleted.|Знімок не знайдено. Можливо, його видалено.|Nie znaleziono migawki. Mogła zostać usunięta.
Preview captured with the archive. Download the MHTML file and open it in Chrome or Edge to read the full saved page offline.|Попередній перегляд збережено разом з архівом. Завантажте файл MHTML та відкрийте його в Chrome або Edge, щоб прочитати всю збережену сторінку офлайн.|Podgląd zapisany razem z archiwum. Pobierz plik MHTML i otwórz go w Chrome lub Edge, aby przeczytać całą zapisaną stronę offline.
PDF snapshot|Знімок PDF|Migawka PDF
Open settings in a tab|Відкрити налаштування у вкладці|Otwórz ustawienia w karcie
Open settings in a tab and see changes here at once|Відкрити налаштування у вкладці й одразу бачити зміни тут|Otwórz ustawienia w karcie i od razu zobacz zmiany tutaj
Go to the settings tab|Перейти до вкладки налаштувань|Przejdź do karty ustawień
Close the map tab|Закрити вкладку з картою|Zamknij kartę z mapą
Close the bookmarks tab|Закрити вкладку із закладками|Zamknij kartę z zakładkami
Marked fine|Позначено як справну|Oznaczono jako sprawną
Page|Сторінка|Strona
Site|Сайт|Witryna
Only http and https links can be checked.|Перевірити можна лише посилання http і https.|Sprawdzić można tylko linki http i https.
Page and site are both unreachable — safe to delete.|Недоступні і сторінка, і сайт — закладку можна видаляти.|Niedostępna jest i strona, i witryna — zakładkę można usunąć.
Open in a tab for review. It closes when you mark or delete the bookmark.|Відкрито у вкладці для перевірки. Вона закриється, коли ви позначите або видалите закладку.|Otwarto w karcie do sprawdzenia. Zamknie się, gdy oznaczysz lub usuniesz zakładkę.
Keep this bookmark out of the problem lists|Більше не показувати цю закладку серед проблемних|Nie pokazuj już tej zakładki wśród problemów
Mark as fine|Позначити як справну|Oznacz jako sprawną
Unmark|Зняти позначку|Usuń oznaczenie
Check again|Перевірити ще раз|Sprawdź ponownie
Check {0} links|Перевірити посилання: {0}|Sprawdź linki: {0}
You’re offline|Немає з’єднання з інтернетом|Jesteś offline
Connect to the internet and try again.|Під’єднайтеся до інтернету й спробуйте ще раз.|Połącz się z internetem i spróbuj ponownie.
Running a basic check|Виконується базова перевірка|Trwa podstawowe sprawdzanie
Without access to sites, 404 pages and server errors look alive. Only links that don’t respond are found.|Без доступу до сайтів сторінки 404 і помилки сервера виглядають робочими. Знаходяться лише посилання, які не відповідають.|Bez dostępu do stron błędy 404 i błędy serwera wyglądają na działające. Wykrywane są tylko linki, które nie odpowiadają.
Check stopped|Перевірку зупинено|Sprawdzanie zatrzymane
Results so far are kept.|Отримані результати збережено.|Dotychczasowe wyniki zostały zachowane.
Check finished|Перевірку завершено|Sprawdzanie zakończone
Delete selected ({0})|Видалити вибрані ({0})|Usuń zaznaczone ({0})
Delete {0} bookmarks|Видалити закладки: {0}|Usuń zakładki: {0}
Check your links|Перевірте свої посилання|Sprawdź swoje linki
Each bookmark is opened twice in the background: the exact saved link and its bare domain. That tells a page that moved apart from a site that’s gone.|Кожна закладка відкривається у фоні двічі: точне збережене посилання та лише домен. Так можна відрізнити переміщену сторінку від сайту, якого більше немає.|Każda zakładka jest otwierana w tle dwa razy: dokładny zapisany link i sama domena. Dzięki temu odróżnisz przeniesioną stronę od witryny, która zniknęła.
all|усі|wszystkie
Allow and recheck|Дозволити й перевірити знову|Zezwól i sprawdź ponownie
The last check was basic: it ran without access to sites, so it only found links that don’t respond at all. Pages that return 404 or a server error show as alive.|Остання перевірка була базовою: без доступу до сайтів вона знайшла лише посилання, які зовсім не відповідають. Сторінки з помилкою 404 або помилкою сервера показано як робочі.|Ostatnie sprawdzanie było podstawowe: bez dostępu do stron wykryło tylko linki, które w ogóle nie odpowiadają. Strony z błędem 404 lub błędem serwera są pokazane jako działające.
Show {0} more of {1}|Показати ще {0} з {1}|Pokaż jeszcze {0} z {1}
No bookmarks in “{0}”|Немає закладок у «{0}»|Brak zakładek w „{0}”
Results appear here as the check runs.|Результати з’являтимуться тут під час перевірки.|Wyniki pojawią się tutaj w trakcie sprawdzania.
Delete {0} selected bookmarks?|Видалити вибрані закладки ({0})?|Usunąć zaznaczone zakładki ({0})?
Delete {0} bookmarks?|Видалити закладки ({0})?|Usunąć zakładki ({0})?
The selected bookmarks will be deleted. You can undo this right after.|Вибрані закладки буде видалено. Одразу після цього можна скасувати.|Zaznaczone zakładki zostaną usunięte. Możesz od razu cofnąć.
Everything listed under “{0}” will be deleted. You can undo this right after.|Усе зі списку «{0}» буде видалено. Одразу після цього можна скасувати.|Wszystko z listy „{0}” zostanie usunięte. Możesz od razu cofnąć.
Checking {0} of {1} links…|Перевірено {0} з {1} посилань…|Sprawdzono {0} z {1} linków…
Stop|Зупинити|Zatrzymaj
Last checked {0}|Остання перевірка: {0}|Ostatnio sprawdzono: {0}
Last check didn’t finish.|Остання перевірка не завершилася.|Ostatnie sprawdzanie nie zostało ukończone.
unchecked|неперевірені|niesprawdzone
Check new|Перевірити нові|Sprawdź nowe
problems|проблеми|problemy
Sites are sometimes down for a moment. Check failed links again.|Сайти іноді ненадовго недоступні. Перевірте проблемні посилання ще раз.|Strony bywają chwilowo niedostępne. Sprawdź problematyczne linki ponownie.
Recheck {0} problems|Перевірити проблемні знову ({0})|Sprawdź ponownie problemy ({0})
Check all again|Перевірити все знову|Sprawdź wszystko ponownie
Redirects home|Переспрямовує на головну|Przekierowuje na stronę główną
Alive · {0}|Працює · {0}|Działa · {0}
Not found · 404|Не знайдено · 404|Nie znaleziono · 404
Gone · 410|Видалено · 410|Usunięto · 410
Error · {0}|Помилка · {0}|Błąd · {0}
Timed out|Час очікування минув|Przekroczono limit czasu
No response|Немає відповіді|Brak odpowiedzi
Problems|Проблеми|Problemy
Every link that failed. Check them yourself, or trust the result and delete.|Усі посилання, які не пройшли перевірку. Перевірте їх самі або довіртеся результату й видаліть.|Wszystkie linki, które nie przeszły sprawdzenia. Sprawdź je samodzielnie albo zaufaj wynikowi i usuń.
Every checked link still works.|Усі перевірені посилання досі працюють.|Wszystkie sprawdzone linki nadal działają.
The site responds, but this exact page doesn’t, or it redirects to the home page.|Сайт відповідає, але саме ця сторінка — ні, або вона переспрямовує на головну.|Witryna odpowiada, ale ta konkretna strona nie, albo przekierowuje na stronę główną.
No moved or removed pages.|Немає переміщених чи видалених сторінок.|Brak przeniesionych ani usuniętych stron.
Neither the page nor its domain responds.|Не відповідають ні сторінка, ні її домен.|Nie odpowiada ani strona, ani jej domena.
Every site responds.|Усі сайти відповідають.|Wszystkie witryny odpowiadają.
The page loads, or you marked it as fine.|Сторінка завантажується, або ви позначили її як справну.|Strona się wczytuje albo oznaczono ją jako sprawną.
Nothing here yet.|Тут поки нічого немає.|Na razie nic tu nie ma.
New since the last check, or not a web link (file:, javascript: and so on).|Закладки, додані після останньої перевірки, або посилання, що не є вебадресами (file:, javascript: тощо).|Nowe od ostatniego sprawdzenia albo inne niż linki internetowe (file:, javascript: itp.).
Every bookmark has been checked.|Усі закладки перевірено.|Wszystkie zakładki zostały sprawdzone.
The link now redirects to the home page, so the page was probably removed or moved.|Посилання тепер переспрямовує на головну, тож сторінку, ймовірно, видалено або переміщено.|Link przekierowuje teraz na stronę główną, więc strona została prawdopodobnie usunięta lub przeniesiona.
The site responds but this page doesn’t, so it may have moved or been removed.|Сайт відповідає, а ця сторінка — ні, тож її могли перемістити або видалити.|Witryna odpowiada, ale ta strona nie, więc mogła zostać przeniesiona lub usunięta.
Neither the page nor the site responds. The site may be gone for good, or just temporarily down.|Не відповідають ні сторінка, ні сайт. Сайту може вже не бути або він тимчасово недоступний.|Nie odpowiada ani strona, ani witryna. Witryna mogła zniknąć na dobre albo jest chwilowo niedostępna.
Switch to the open page|Перейти до відкритої сторінки|Przejdź do otwartej strony
Open page|Відкрити сторінку|Otwórz stronę
Open home page|Відкрити головну сторінку сайту|Otwórz stronę główną witryny
Close tab|Закрити вкладку|Zamknij kartę
Map|Карта|Mapa
Map of the day|Карта дня|Mapa dnia
Pause replay|Призупинити відтворення|Wstrzymaj odtwarzanie
Replay the day|Відтворити день|Odtwórz dzień
Replay position|Позиція відтворення|Pozycja odtwarzania
Show the whole day|Показати весь день|Pokaż cały dzień
Open the map in a tab|Відкрити карту у вкладці|Otwórz mapę w karcie
{0} sites, {1} moves|Сайтів: {0}, переходів: {1}|Witryny: {0}, przejścia: {1}
New tab: {0} fresh starts|Нова вкладка: нових початків — {0}|Nowa karta: nowych początków — {0}
{0}: {1} focused|{0}: у фокусі {1}|{0}: w fokusie {1}
In the background|У фоні|W tle
Playing or on screen while you worked elsewhere. Not counted as focused time.|Грало або було на екрані, поки ви працювали деінде. Не входить у час у фокусі.|Grało lub było na ekranie, gdy pracowałeś gdzie indziej. Nie wlicza się do czasu w fokusie.
seen {0}|на екрані {0}|na ekranie {0}
Paths|Шляхи|Ścieżki
link or new tab|посилання або нова вкладка|link lub nowa karta
tab switch|перемикання вкладок|przełączenie kart
played sound|грав звук|grał dźwięk
Circle size is focused time. Drag to move, scroll to zoom, click a site for details.|Розмір кола — час у фокусі. Тягніть, щоб рухати, прокручуйте, щоб масштабувати, клацніть сайт для деталей.|Rozmiar koła to czas w fokusie. Przeciągnij, aby przesunąć, przewiń, aby powiększyć, kliknij witrynę po szczegóły.
This day was recorded before paths: moves follow the order of visits.|Цей день записано до появи шляхів: переходи відновлено з порядку відвідувань.|Ten dzień nagrano przed ścieżkami: przejścia odtworzono z kolejności wizyt.
Path recording is off.|Запис шляхів вимкнено.|Zapis ścieżek jest wyłączony.
{0} fresh starts: typed addresses, searches, bookmarks and new tabs.|Нових початків: {0} — введені адреси, пошук, закладки й нові вкладки.|Nowych początków: {0} — wpisane adresy, wyszukiwania, zakładki i nowe karty.
Focused|У фокусі|W fokusie
Sound in background|Звук у фоні|Dźwięk w tle
On screen, not focused|На екрані, не у фокусі|Na ekranie, bez fokusu
Links inside|Переходів усередині|Przejść wewnątrz
Came from|Звідки прийшли|Skąd przyszli
Went to|Куди пішли|Dokąd poszli
Pages|Сторінки|Strony
Detailed paths are on: typed addresses, searches, bookmarks and Back are told apart.|Детальні шляхи ввімкнено: введені адреси, пошук, закладки й «Назад» розрізняються.|Szczegółowe ścieżki włączone: wpisane adresy, wyszukiwania, zakładki i „Wstecz” są rozróżniane.
Allow navigation details to tell typed addresses, searches, bookmarks and Back apart from links.|Дозвольте дані навігації, щоб відрізняти введені адреси, пошук, закладки й «Назад» від посилань.|Zezwól na dane nawigacji, aby odróżniać wpisane adresy, wyszukiwania, zakładki i „Wstecz” od linków.
Detailed paths|Детальні шляхи|Szczegółowe ścieżki
Record paths between pages|Записувати шляхи між сторінками|Zapisuj ścieżki między stronami
Which page led to which, for the Map. Stays in this browser.|Яка сторінка привела до якої — для карти. Лишається в цьому браузері.|Która strona prowadziła do której — dla mapy. Zostaje w tej przeglądarce.
Record background tabs|Записувати фонові вкладки|Zapisuj karty w tle
Tabs playing sound, or showing in another window, while you work elsewhere. Kept apart from focused time.|Вкладки, що грають звук або видні в іншому вікні, поки ви працюєте деінде. Рахуються окремо від часу у фокусі.|Karty grające dźwięk lub widoczne w innym oknie, gdy pracujesz gdzie indziej. Liczone osobno od czasu w fokusie.
Followed a link|Перейшли за посиланням|Przejście z linku
Opened in a new tab|Відкрили в новій вкладці|Otwarto w nowej karcie
Switched tabs|Перемкнули вкладку|Przełączono kartę
Started fresh|Почали з нуля|Nowy początek
Searched|Пошук|Wyszukiwanie
From a bookmark|Із закладки|Z zakładki
Went back|Назад|Wstecz
Your Chrome bookmarks, here|Ваші закладки Chrome — тут|Twoje zakładki Chrome — tutaj
Browse and reorganize bookmarks as a tree, file new ones automatically and find dead or duplicate links. Changes sync with Chrome.|Переглядайте й упорядковуйте закладки деревом, автоматично впорядковуйте нові та знаходьте мертві чи дубльовані посилання. Зміни синхронізуються з Chrome.|Przeglądaj i porządkuj zakładki jako drzewo, automatycznie układaj nowe i znajduj martwe lub zdublowane linki. Zmiany synchronizują się z Chrome.
Bookmark tools|Інструменти закладок|Narzędzia zakładek
{0} bookmarks · {1} folders|Закладок: {0} · тек: {1}|Zakładki: {0} · foldery: {1}
Bookmark access|Доступ до закладок|Dostęp do zakładek
Shows the Bookmarks view and includes bookmarks in quick search. Changes you make here are made to your Chrome bookmarks and sync like any other edit.|Вмикає вкладку «Закладки» і додає закладки в швидкий пошук. Зміни тут вносяться у ваші закладки Chrome і синхронізуються як звичайні.|Włącza widok Zakładki i dodaje zakładki do szybkiego wyszukiwania. Zmiany tutaj trafiają do zakładek Chrome i synchronizują się jak zwykle.
Folders are listed above bookmarks in the Bookmarks tree.|У дереві закладок теки показано над закладками.|W drzewie zakładek foldery są nad zakładkami.
Order|Порядок|Kolejność
A–Z only changes how the tree is shown. To sort a folder in Chrome too, use “Sort A–Z” in its menu.|А–Я змінює лише відображення дерева. Щоб відсортувати теку і в Chrome, виберіть «Сортувати А–Я» в її меню.|A–Z zmienia tylko wygląd drzewa. Aby posortować folder także w Chrome, użyj „Sortuj A–Z” w jego menu.
As in Chrome|Як у Chrome|Jak w Chrome
A–Z|А–Я|A–Z
When you press the star, the new bookmark moves into the folder where it belongs. For example, a new github.com page goes to the folder that already holds your other GitHub links.|Коли ви натискаєте зірочку, нова закладка переміщується в потрібну теку. Наприклад, нова сторінка github.com потрапить у теку, де вже лежать інші ваші посилання на GitHub.|Gdy klikniesz gwiazdkę, nowa zakładka trafia do właściwego folderu. Na przykład nowa strona github.com trafi do folderu z innymi linkami do GitHub.
Only bookmarks saved to the default spot (Bookmarks bar, Other bookmarks or the last-used folder) are moved; a folder you picked yourself is respected. Matching sites are used first, then Gemini if an API key is set in AI. Imports and moves are left alone. Every move is listed in Filing history with Undo.|Переміщуються лише закладки, збережені в типове місце (панель закладок, «Інші закладки» або остання використана тека); теку, яку ви вибрали самі, не чіпаємо. Спершу шукаються збіги за сайтом, потім Gemini, якщо в розділі ШІ задано ключ. Імпорт і переміщення не зачіпаються. Кожне переміщення є в історії впорядкування з кнопкою «Скасувати».|Przenoszone są tylko zakładki zapisane w domyślnym miejscu (pasek zakładek, Inne zakładki lub ostatnio użyty folder); folder wybrany przez Ciebie jest zachowany. Najpierw szukamy pasującej witryny, potem Gemini, jeśli w AI jest klucz. Importy i przeniesienia są pomijane. Każde przeniesienie jest w historii z opcją Cofnij.
Notify when filed|Сповіщати про впорядкування|Powiadamiaj o uporządkowaniu
A small system notification says where the bookmark went.|Невелике системне сповіщення покаже, куди потрапила закладка.|Małe powiadomienie systemowe pokaże, gdzie trafiła zakładka.
Where folders created by AI sorting or filing are placed.|Де створюються теки, які додає ШІ-сортування або впорядкування.|Gdzie trafiają foldery tworzone przez sortowanie AI lub porządkowanie.
AI sorting and folder suggestions use the Gemini key from the AI section. Titles, links and folder names are sent only when an AI feature runs.|ШІ-сортування й підказки тек використовують ключ Gemini з розділу ШІ. Назви, посилання й назви тек надсилаються лише під час роботи ШІ-функції.|Sortowanie AI i podpowiedzi folderów używają klucza Gemini z sekcji AI. Tytuły, linki i nazwy folderów są wysyłane tylko podczas działania funkcji AI.
Open a web page first, then save it here.|Спершу відкрийте вебсторінку, потім збережіть її тут.|Najpierw otwórz stronę, potem zapisz ją tutaj.
Opened {0} tabs|Відкрито вкладок: {0}|Otwarto kart: {0}
Page saved to {0}|Сторінку збережено в {0}|Strona zapisana w {0}
Add a Gemini API key in Settings → AI first.|Спершу додайте ключ Gemini у Налаштування → ШІ.|Najpierw dodaj klucz Gemini w Ustawienia → AI.
Moved|Переміщено|Przeniesiono
Bookmark saved|Закладку збережено|Zakładka zapisana
Filter bookmarks|Фільтр закладок|Filtruj zakładki
Stop selecting|Завершити вибір|Zakończ zaznaczanie
Select bookmarks|Вибрати закладки|Zaznacz zakładki
No bookmarks match “{0}”.|Немає закладок за запитом «{0}».|Brak zakładek pasujących do „{0}”.
Empty folder|Порожня тека|Pusty folder
Save current page here|Зберегти поточну сторінку сюди|Zapisz bieżącą stronę tutaj
Open in a tab · click to switch|Відкрито у вкладці · натисніть, щоб перейти|Otwarte w karcie · kliknij, aby przejść
Save current page to {0}|Зберегти поточну сторінку в {0}|Zapisz bieżącą stronę w {0}
Open {0} in a new tab|Відкрити {0} у новій вкладці|Otwórz {0} w nowej karcie
Open in a background tab|Відкрити у фоновій вкладці|Otwórz w karcie w tle
Open {0} in tabs|Відкрити {0} у вкладках|Otwórz {0} w kartach
Move to…|Перемістити в…|Przenieś do…
AI sort selection|ШІ-сортування вибраного|Sortuj zaznaczone przez AI
Delete {0}|Видалити {0}|Usuń {0}
Switch to tab|Перейти до вкладки|Przejdź do karty
Open in new window|Відкрити в новому вікні|Otwórz w nowym oknie
Copy link|Копіювати посилання|Kopiuj link
Link copied|Посилання скопійовано|Link skopiowany
Open all ({0})|Відкрити все ({0})|Otwórz wszystkie ({0})
New bookmark here|Нова закладка тут|Nowa zakładka tutaj
New folder here|Нова тека тут|Nowy folder tutaj
Sort A–Z (folders first)|Сортувати А–Я (теки вгорі)|Sortuj A–Z (foldery na górze)
Folder sorted|Теку відсортовано|Folder posortowany
AI sort this folder|ШІ-сортування цієї теки|Sortuj ten folder przez AI
Collapse|Згорнути|Zwiń
Expand|Розгорнути|Rozwiń
Collapse all folders|Згорнути всі теки|Zwiń wszystkie foldery
Expand all folders|Розгорнути всі теки|Rozwiń wszystkie foldery
Edit|Редагувати|Edytuj
Delete folder|Видалити теку|Usuń folder
Edit bookmark|Редагувати закладку|Edytuj zakładkę
Rename folder|Перейменувати теку|Zmień nazwę folderu
Folder created|Теку створено|Folder utworzony
Delete {0} items?|Видалити елементів: {0}?|Usunąć elementy: {0}?
Delete this item?|Видалити цей елемент?|Usunąć ten element?
Folders are removed with everything inside them. You can undo right after.|Теки видаляються разом із вмістом. Одразу після цього можна скасувати.|Foldery są usuwane z całą zawartością. Możesz od razu cofnąć.
Deleted|Видалено|Usunięto
Review AI moves|Перегляньте переміщення від ШІ|Przejrzyj przeniesienia AI
Choose which suggestions to apply. You can change any destination.|Виберіть, які пропозиції застосувати. Будь-яку теку призначення можна змінити.|Wybierz propozycje do zastosowania. Każdy cel można zmienić.
Apply selected moves|Застосувати вибрані переміщення|Zastosuj wybrane przeniesienia
just now|щойно|przed chwilą
{0} min ago|{0} хв тому|{0} min temu
When you press the star in Chrome, the new bookmark is moved into the folder where it belongs. Every such move is listed here, so nothing happens behind your back.|Коли ви натискаєте зірочку в Chrome, нова закладка переміщується в потрібну теку. Кожне таке переміщення видно тут — нічого не відбувається непомітно.|Gdy klikniesz gwiazdkę w Chrome, nowa zakładka trafia do właściwego folderu. Każde takie przeniesienie jest tutaj, więc nic nie dzieje się za Twoimi plecami.
Automatic filing is off, so new bookmarks stay where Chrome puts them. Turn it on in settings to have them sorted for you.|Автоматичне впорядкування вимкнене, тож нові закладки лишаються там, куди їх кладе Chrome. Увімкніть його в налаштуваннях, щоб вони сортувалися самі.|Automatyczne porządkowanie jest wyłączone, więc nowe zakładki zostają tam, gdzie zapisze je Chrome. Włącz je w ustawieniach.
Filing settings|Налаштування впорядкування|Ustawienia porządkowania
What you will see here|Що тут буде|Co tu zobaczysz
Filed|Розкладено|Przeniesiono
“React docs” → Bookmarks bar / Dev / Frontend, because your other react.dev links are there.|«React docs» → Панель закладок / Dev / Frontend, бо там уже є інші ваші посилання на react.dev.|„React docs” → Pasek zakładek / Dev / Frontend, bo tam są Twoje inne linki do react.dev.
Filed by AI|Розкладено ШІ|Przeniesione przez AI
“Pasta recipe” → Other bookmarks / Cooking (new folder), suggested by Gemini when no folder matched.|«Рецепт пасти» → Інші закладки / Кулінарія (нова тека), запропоновано Gemini, коли жодна тека не підійшла.|„Przepis na makaron” → Inne zakładki / Gotowanie (nowy folder), zaproponowane przez Gemini, gdy żaden folder nie pasował.
Already bookmarked|Уже в закладках|Już w zakładkach
You saved a page that already exists in Reading list; nothing was added twice.|Ви зберегли сторінку, яка вже є в теці «Почитати»; дубль не додано.|Zapisano stronę, która już jest w folderze Do przeczytania; nic nie dodano drugi raz.
Only bookmarks saved to the default spot are moved. If you pick a folder yourself in the star dialog, it stays there. Undo puts a bookmark back where Chrome saved it and removes any folder that was created for it.|Переміщуються лише закладки, збережені в типове місце. Якщо ви самі вибрали теку в діалозі зірочки, закладка там і лишиться. «Скасувати» повертає закладку туди, куди її зберіг Chrome, і видаляє створену для неї теку.|Przenoszone są tylko zakładki zapisane w domyślnym miejscu. Jeśli sam wybierzesz folder w oknie gwiazdki, zakładka tam zostanie. Cofnij przywraca zakładkę tam, gdzie zapisał ją Chrome, i usuwa utworzony dla niej folder.
Nothing filed yet|Ще нічого не переміщено|Jeszcze nic nie przeniesiono
Star any page in Chrome. If a folder already holds that site, the bookmark appears there and the move shows up here.|Додайте будь-яку сторінку в закладки зірочкою. Якщо якась тека вже містить цей сайт, закладка з’явиться там, а переміщення — тут.|Dodaj dowolną stronę gwiazdką. Jeśli jakiś folder zawiera już tę witrynę, zakładka trafi tam, a przeniesienie pojawi się tutaj.
Move undone|Переміщення скасовано|Przeniesienie cofnięte
Switch to a web page first|Спершу перейдіть на вебсторінку|Najpierw przejdź na stronę internetową
Save page works on the tab you are looking at. Open any website (not a new tab or a chrome:// page) and come back here.|«Зберегти сторінку» працює з вкладкою, яку ви зараз бачите. Відкрийте будь-який сайт (не нову вкладку й не сторінку chrome://) і поверніться сюди.|Zapisz stronę działa na karcie, którą oglądasz. Otwórz dowolną witrynę (nie nową kartę ani stronę chrome://) i wróć tutaj.
It then suggests the right folder, or shows where the page is already saved so you can move it.|Тоді тут з’явиться підказка теки або місце, де сторінка вже збережена, щоб її можна було перемістити.|Wtedy zobaczysz podpowiedź folderu albo miejsce, gdzie strona jest już zapisana, aby ją przenieść.
Couldn’t get a suggestion|Не вдалося отримати підказку|Nie udało się uzyskać podpowiedzi
Bookmark moved|Закладку переміщено|Zakładka przeniesiona
Couldn’t save the bookmark|Не вдалося зберегти закладку|Nie udało się zapisać zakładki
This tab is already bookmarked. Pick another folder to move it there, or remove it.|Ця вкладка вже є в закладках. Виберіть іншу теку, щоб перемістити її, або видаліть.|Ta karta jest już w zakładkach. Wybierz inny folder, aby ją przenieść, albo ją usuń.
Saves the tab you are looking at. The folder below is a suggestion: change it or create a new one, then save.|Зберігає вкладку, яку ви зараз бачите. Тека нижче — це підказка: змініть її або створіть нову, потім збережіть.|Zapisuje kartę, którą oglądasz. Folder poniżej to podpowiedź: zmień go lub utwórz nowy, a potem zapisz.
Bookmark title|Назва закладки|Tytuł zakładki
Remove bookmark|Видалити закладку|Usuń zakładkę
Already saved in|Уже збережено в|Już zapisano w
and {0} more|і ще {0}|i {0} więcej
Suggested because your other links from {0} are in this folder.|Запропоновано, бо ваші інші посилання з {0} лежать у цій теці.|Proponowane, bo Twoje inne linki z {0} są w tym folderze.
Optional|Необов’язково|Opcjonalnie
Context for AI|Контекст для ШІ|Kontekst dla AI
e.g. reference for my React side project|напр. довідка для мого pet-проєкту на React|np. materiał do mojego projektu w React
Set up|Налаштувати|Skonfiguruj
Without AI, folders are suggested from sites you already saved. Add a Gemini key for smarter suggestions.|Без ШІ теки підказуються за сайтами, які ви вже зберегли. Додайте ключ Gemini для розумніших підказок.|Bez AI foldery są podpowiadane na podstawie zapisanych już witryn. Dodaj klucz Gemini, aby uzyskać lepsze podpowiedzi.
Suggest folder|Підказати теку|Podpowiedz folder
Saved here|Збережено тут|Zapisano tutaj
Move here|Перемістити сюди|Przenieś tutaj
Save bookmark|Зберегти закладку|Zapisz zakładkę
Opens every bookmark quietly in the background and tells you which links are dead, so you can clean them up.|Тихо відкриває кожну закладку у фоні й показує, які посилання мертві, щоб ви могли їх прибрати.|Po cichu otwiera każdą zakładkę w tle i pokazuje, które linki są martwe, aby je uporządkować.
How to read the results|Як читати результати|Jak czytać wyniki
Alive|Працює|Działa
example.com/docs loads normally. Nothing to do.|example.com/docs відкривається нормально. Нічого робити не треба.|example.com/docs ładuje się normalnie. Nic nie trzeba robić.
Page changed|Сторінка змінилася|Strona zmieniona
blog.example.com/2019/post returns 404, but blog.example.com still works. The article moved or was removed; search the site for it or delete the bookmark.|blog.example.com/2019/post повертає 404, але blog.example.com працює. Статтю перенесли або видалили: пошукайте її на сайті або видаліть закладку.|blog.example.com/2019/post zwraca 404, ale blog.example.com działa. Artykuł przeniesiono lub usunięto: poszukaj go na stronie albo usuń zakładkę.
Site down|Сайт недоступний|Witryna nie działa
old-startup.io does not answer at all. The whole site is gone, so the bookmark is safe to delete.|old-startup.io зовсім не відповідає. Сайту більше немає, тож закладку можна сміливо видалити.|old-startup.io w ogóle nie odpowiada. Witryny już nie ma, więc zakładkę można bezpiecznie usunąć.
Not checked|Не перевірено|Nie sprawdzono
Bookmarks added after the last check, or links like javascript: and file: that cannot be opened.|Закладки, додані після останньої перевірки, або посилання на кшталт javascript: і file:, які не можна відкрити.|Zakładki dodane po ostatnim sprawdzeniu lub linki typu javascript: i file:, których nie da się otworzyć.
Nothing is deleted automatically. Use “Mark as fine” to keep a link that is reported by mistake (for example a page behind a login).|Нічого не видаляється автоматично. Натисніть «Позначити як справну», щоб залишити посилання, позначене помилково (наприклад, сторінку за логіном).|Nic nie jest usuwane automatycznie. Użyj „Oznacz jako sprawną”, aby zachować link zgłoszony przez pomyłkę (np. stronę za logowaniem).
Save page|Зберегти сторінку|Zapisz stronę
AI shares your existing Gemini settings. Bookmark titles, URLs and folder names are sent to Gemini only when an AI feature runs.|ШІ використовує ваші наявні налаштування Gemini. Назви закладок, адреси й назви тек надсилаються в Gemini лише під час роботи ШІ-функції.|AI używa istniejących ustawień Gemini. Tytuły zakładek, adresy i nazwy folderów trafiają do Gemini tylko podczas działania funkcji AI.
AI sort|ШІ-сортування|Sortowanie AI
Already well organized|Уже добре впорядковано|Już dobrze uporządkowane
Automatic AI search|Автоматичний ШІ-пошук|Automatyczne wyszukiwanie AI
Automatic filing and context-menu saves appear here.|Тут з’являються автоматичне впорядкування й збереження з контекстного меню.|Tu pojawia się automatyczne porządkowanie i zapisy z menu kontekstowego.
Automatically file new bookmarks|Автоматично впорядковувати нові закладки|Automatycznie porządkuj nowe zakładki
Bookmark removed|Закладку видалено|Zakładka usunięta
Bookmark settings|Налаштування закладок|Ustawienia zakładek
Bookmarks bar|Панель закладок|Pasek zakładek
Edit bookmark item|Редагувати закладку|Edytuj zakładkę
Enable bookmarks|Увімкнути закладки|Włącz zakładki
Enable filing notifications|Увімкнути сповіщення про впорядкування|Włącz powiadomienia o porządkowaniu
Filing history|Історія переміщень|Historia porządkowania
Folders|Теки|Foldery
Manage your Chrome bookmarks here. Changes sync with the browser bookmark manager.|Керуйте закладками Chrome тут. Зміни синхронізуються зі стандартним менеджером закладок.|Zarządzaj tu zakładkami Chrome. Zmiany synchronizują się z menedżerem zakładek przeglądarki.
New bookmark|Нова закладка|Nowa zakładka
New folders go to|Нові теки створювати в|Nowe foldery tworzyć w
No bookmarks found.|Закладок не знайдено.|Nie znaleziono zakładek.
Open bookmarks in a tab|Відкрити закладки у вкладці|Otwórz zakładki w karcie
Other bookmarks|Інші закладки|Inne zakładki
Search bookmarks|Пошук закладок|Szukaj zakładek
Site check|Перевірка сайтів|Sprawdzanie stron
Uses Gemini when configured, otherwise matching sites already in your folders. Manual moves and imports are left alone. Undo is in Filing history.|Використовує Gemini, якщо його налаштовано, інакше — теки, де вже є цей сайт. Ручні переміщення й імпорт не зачіпаються. Скасування — в історії впорядкування.|Używa Gemini, jeśli jest skonfigurowane, w przeciwnym razie folderów z tą samą stroną. Ręczne przeniesienia i importy pozostają bez zmian. Cofnięcie jest w historii porządkowania.
Media controls for {0}|Керування медіа для {0}|Sterowanie multimediami dla {0}
Playing sound · right-click for controls|Відтворює звук · правий клік для керування|Odtwarza dźwięk · kliknij prawym przyciskiem, aby sterować
Media controls|Керування медіа|Sterowanie multimediami
Play/pause, previous and next on tabs playing sound, and a volume bar when you hover the speaker.|Відтворення/пауза, попередній і наступний на вкладках зі звуком, а також повзунок гучності при наведенні на динамік.|Odtwarzanie/pauza, poprzedni i następny na kartach z dźwiękiem oraz suwak głośności po najechaniu na głośnik.
Chrome asks once for access to sites, because the buttons press play, next and volume inside the page. Next and previous work on YouTube, YouTube Music, Spotify, SoundCloud and players with labelled buttons. A paused player keeps its buttons until the tab closes or leaves the site. Turning this off removes the buttons; the speaker and mute stay.|Chrome один раз попросить доступ до сайтів, бо кнопки натискають відтворення, наступний і гучність усередині сторінки. Наступний і попередній працюють на YouTube, YouTube Music, Spotify, SoundCloud і в плеєрах з підписаними кнопками. Плеєр на паузі зберігає кнопки, доки вкладку не закрито або вона не перейде на інший сайт. Якщо вимкнути, кнопки зникнуть; динамік і вимкнення звуку залишаться.|Chrome raz poprosi o dostęp do stron, bo przyciski naciskają odtwarzanie, następny i głośność wewnątrz strony. Następny i poprzedni działają w YouTube, YouTube Music, Spotify, SoundCloud i odtwarzaczach z opisanymi przyciskami. Wstrzymany odtwarzacz zachowuje przyciski, dopóki karta nie zostanie zamknięta lub nie opuści strony. Po wyłączeniu przyciski znikną; głośnik i wyciszanie zostaną.
Previous|Попередній|Poprzedni
Next|Наступний|Następny
Play|Відтворити|Odtwórz
Pause|Пауза|Pauza
Paused players|Плеєри на паузі|Wstrzymane odtwarzacze
Mute tab|Вимкнути звук вкладки|Wycisz kartę
Unmute tab|Увімкнути звук вкладки|Wyłącz wyciszenie karty
Volume for {0}|Гучність для {0}|Głośność dla {0}
No volume control on this page.|На цій сторінці немає керування гучністю.|Na tej stronie nie ma sterowania głośnością.
Turn on Media controls in Settings for a volume bar.|Увімкніть «Керування медіа» в налаштуваннях, щоб отримати повзунок гучності.|Włącz „Sterowanie multimediami” w ustawieniach, aby mieć suwak głośności.
Media controls stay off because Chrome did not grant access to sites.|«Керування медіа» залишається вимкненим, бо Chrome не надав доступу до сайтів.|„Sterowanie multimediami” pozostaje wyłączone, bo Chrome nie przyznał dostępu do stron.
Could not change Media controls. Please try again.|Не вдалося змінити «Керування медіа». Спробуйте ще раз.|Nie udało się zmienić „Sterowania multimediami”. Spróbuj ponownie.
Mute {0}|Вимкнути звук: {0}|Wycisz: {0}
Unmute {0}|Увімкнути звук: {0}|Wyłącz wyciszenie: {0}
Muted · stays silent until you unmute it|Звук вимкнено · вкладка мовчатиме, доки ви не ввімкнете звук|Wyciszona · pozostanie cicha, dopóki nie wyłączysz wyciszenia
Mute this tab, even when it plays again|Вимкнути звук цієї вкладки, навіть якщо вона знову щось відтворить|Wycisz tę kartę, nawet gdy znowu zacznie odtwarzać
Always show the sound panel|Завжди показувати панель звуку|Zawsze pokazuj panel dźwięku
Tabs playing sound appear under the header with their controls and a mute switch, without clicking the speaker.|Вкладки зі звуком з’являються під заголовком разом із керуванням і перемикачем звуку — без кліку на динамік.|Karty z dźwiękiem pojawiają się pod nagłówkiem razem ze sterowaniem i przełącznikiem wyciszenia — bez klikania głośnika.
The panel opens by itself as soon as a tab makes sound and closes when nothing is playing, paused or muted. Mute is Chrome’s own tab mute: the tab stays silent even if it starts playing again or reloads, until you unmute it. Play/pause, next and the volume bar need Media controls.|Панель відкривається сама, щойно якась вкладка видає звук, і ховається, коли нічого не грає, не стоїть на паузі й не вимкнено. Вимкнення звуку — це вбудоване вимкнення звуку вкладки в Chrome: вкладка мовчить, навіть якщо знову почне відтворення чи перезавантажиться, доки ви не ввімкнете звук. Для відтворення/паузи, наступного й повзунка гучності потрібне «Керування медіа».|Panel otwiera się sam, gdy tylko karta wyda dźwięk, i chowa się, gdy nic nie gra, nie jest wstrzymane ani wyciszone. Wyciszenie to wbudowane wyciszenie karty w Chrome: karta milczy, nawet gdy znowu zacznie odtwarzać lub się przeładuje, dopóki nie wyłączysz wyciszenia. Odtwarzanie/pauza, następny i suwak głośności wymagają „Sterowania multimediami”.
Could not change the sound panel. Please try again.|Не вдалося змінити панель звуку. Спробуйте ще раз.|Nie udało się zmienić panelu dźwięku. Spróbuj ponownie.
Snap volume to marks|Прив’язувати гучність до позначок|Przyciągaj głośność do znaczników
The volume bar stops at 0, 1 and every 5 %, or at every 1 % up to 10 and every 10 % above in Custom mode.|Повзунок гучності зупиняється на 0, 1 і кожних 5 %, а в режимі «Власний» — на кожному 1 % до 10 і кожних 10 % вище.|Suwak głośności zatrzymuje się na 0, 1 i co 5 %, a w trybie „Własny” — co 1 % do 10 i co 10 % powyżej.
Turn off to set any whole percent. Arrow keys move one mark at a time either way.|Вимкніть, щоб ставити будь-який цілий відсоток. Стрілки в будь-якому разі рухають на одну позначку.|Wyłącz, aby ustawić dowolny pełny procent. Strzałki i tak przesuwają o jeden znacznik.
Volume bar|Повзунок гучності|Suwak głośności
Change volume in 0.1 % steps|Змінювати гучність кроком 0,1 %|Zmieniaj głośność co 0,1 %
Dragging and the arrow keys move the volume by 0.1 %, and the number shows one decimal.|Перетягування і стрілки змінюють гучність на 0,1 %, а число показує один знак після коми.|Przeciąganie i strzałki zmieniają głośność o 0,1 %, a liczba pokazuje jedno miejsce po przecinku.
Turning this on turns off snapping to marks, and the other way round. YouTube and some other players only take whole percents, so they round to the nearest one.|Увімкнення цього вимикає прив’язку до позначок, і навпаки. YouTube та деякі інші плеєри приймають лише цілі відсотки, тож округлюють до найближчого.|Włączenie tego wyłącza przyciąganie do znaczników i odwrotnie. YouTube i niektóre inne odtwarzacze przyjmują tylko pełne procenty, więc zaokrąglają do najbliższego.
Volume bar mode|Режим повзунка гучності|Tryb suwaka głośności
Linear|Лінійний|Liniowy
Custom|Власний|Własny
Perceptual|Перцептивний|Percepcyjny
Linear spreads 0–100 % evenly. Custom gives 0–10 % the left half. Perceptual moves evenly in loudness.|Лінійний рівномірно розподіляє 0–100 %. Власний віддає 0–10 % ліву половину. Перцептивний змінюється рівномірно за гучністю на слух.|Liniowy rozkłada 0–100 % równo. Własny oddaje 0–10 % lewą połowę. Percepcyjny zmienia się równo według słyszalnej głośności.
Perceptual follows decibels, the way loudness is heard, and shows how far along the bar you are rather than the raw volume: half way is about −35 dB. Switching modes keeps the current volume.|Перцептивний іде за децибелами — так, як ми чуємо гучність, — і показує положення на повзунку, а не сиру гучність: середина — це близько −35 дБ. Перемикання режиму не змінює поточну гучність.|Percepcyjny podąża za decybelami — tak, jak słyszymy głośność — i pokazuje położenie na suwaku, a nie surową głośność: połowa to około −35 dB. Zmiana trybu nie zmienia bieżącej głośności.
Could not change the volume bar. Please try again.|Не вдалося змінити повзунок гучності. Спробуйте ще раз.|Nie udało się zmienić suwaka głośności. Spróbuj ponownie.
Still saving. Try the move again in a moment.|Ще триває збереження. Повторіть переміщення за мить.|Zapisywanie nadal trwa. Ponów przeniesienie za chwilę.
No player found on this page.|На цій сторінці не знайдено плеєра.|Nie znaleziono odtwarzacza na tej stronie.
This player has no next button.|У цього плеєра немає кнопки «Наступний».|Ten odtwarzacz nie ma przycisku „Następny”.
This player cannot do that.|Цей плеєр так не вміє.|Ten odtwarzacz tego nie potrafi.
This page does not allow extensions to control it.|Ця сторінка не дозволяє розширенням керувати нею.|Ta strona nie pozwala rozszerzeniom na sterowanie.
Playing sound|Відтворює звук|Odtwarza dźwięk
Playing sound: {0}|Відтворює звук: {0}|Odtwarza dźwięk: {0}
{0} tabs are playing sound|Вкладок зі звуком: {0}|Kart odtwarzających dźwięk: {0}
Show tabs playing sound|Показати вкладки зі звуком|Pokaż karty odtwarzające dźwięk
Playing sound · switch to this tab|Відтворює звук · перейти до цієї вкладки|Odtwarza dźwięk · przejdź do tej karty
Playing sound · switch to {0}|Відтворює звук · перейти до {0}|Odtwarza dźwięk · przejdź do {0}
{0} tabs inside are playing sound|Вкладок зі звуком усередині: {0}|Kart w środku odtwarzających dźwięk: {0}
Delete with contents|Видалити разом із вмістом|Usuń wraz z zawartością
Deleted with contents.|Видалено разом із вмістом.|Usunięto wraz z zawartością.
Delete with contents also closes the open tabs inside and removes saved links, nested folders and rules. Undo restores the tree, but closed Chrome tabs stay closed.|«Видалити разом із вмістом» також закриває відкриті вкладки всередині та прибирає збережені посилання, вкладені теки й правила. Скасування поверне все в дерево, але закритих вкладок Chrome не відкриє.|„Usuń wraz z zawartością” zamyka też otwarte karty w środku i usuwa zapisane linki, zagnieżdżone foldery i reguły. Cofnij przywróci drzewo, ale nie otworzy zamkniętych kart Chrome.
Opened from pin {0}|Відкрито із закріпленої вкладки {0}|Otwarte z przypiętej karty {0}
Tabs opened from the pin {0} · click to switch to it|Вкладки, відкриті із закріпленої вкладки {0} · натисніть, щоб перейти до неї|Karty otwarte z przypiętej karty {0} · kliknij, aby do niej przejść
Group tabs opened from pins|Групувати вкладки, відкриті із закріплених вкладок|Grupuj karty otwarte z przypiętych kart
A tab opened from a pinned tab goes into a folder named after the pin.|Вкладка, відкрита із закріпленої вкладки, потрапляє в теку з назвою цієї вкладки.|Karta otwarta z przypiętej karty trafia do folderu o nazwie tej karty.
The folder appears first in the pin's workspace and carries a pin mark that switches to the pin. Later tabs from the same pin join it. It disappears once it holds nothing; saved addresses keep it.|Тека з’являється першою в просторі закріпленої вкладки й має позначку, яка перемикає на цю вкладку. Наступні вкладки з тієї ж закріпленої вкладки додаються до неї. Вона зникає, коли порожня; збережені адреси її зберігають.|Folder pojawia się jako pierwszy w obszarze przypiętej karty i ma znacznik, który przełącza do tej karty. Kolejne karty z tej samej przypiętej karty dołączają do niego. Znika, gdy jest pusty; zapisane adresy go zachowują.
Storage used|Використано сховища|Zajęte miejsce
Refresh|Оновити|Odśwież
{0} library, activity and snapshots · {1} settings · {2} available in this profile|Бібліотека, активність і знімки: {0} · налаштування: {1} · доступно в цьому профілі: {2}|Biblioteka, aktywność i migawki: {0} · ustawienia: {1} · dostępne w tym profilu: {2}
Measuring…|Вимірювання…|Pomiar…
Bring back {0} tabs from other windows in {1}|Повернути вкладок з інших вікон: {0} у {1}|Przywróć karty z innych okien: {0} w {1}
{0} tabs inside are open in another window · click to bring them back|Вкладок усередині відкрито в іншому вікні: {0} · натисніть, щоб повернути їх|Kart w środku otwartych w innym oknie: {0} · kliknij, aby je przywrócić
Bring tabs back to main window|Повернути вкладки в головне вікно|Przywróć karty do głównego okna
Your rules|Ваші правила|Twoje reguły
{0} active of {1} rules. If several match, the longest pattern wins.|Активних правил: {0} з {1}. Якщо підходить кілька, діє найдовший шаблон.|Aktywne reguły: {0} z {1}. Gdy pasuje kilka, działa najdłuższy wzorzec.
No rules yet. Add them from the Rules tab or from a folder menu.|Правил ще немає. Додайте їх на вкладці «Правила» або з меню теки.|Nie ma jeszcze reguł. Dodaj je na karcie „Reguły” lub z menu folderu.
New tab in {0}|Нова вкладка в {0}|Nowa karta w {0}
New tab in this folder|Нова вкладка в цій теці|Nowa karta w tym folderze
Auto group|Автогрупування|Autogrupowanie
Auto grouping|Автоматичне групування|Automatyczne grupowanie
Organize tabs with rules from your folders or with AI, and clear out duplicates.|Упорядковуйте вкладки за правилами з ваших тек або за допомогою ШІ й прибирайте дублікати.|Porządkuj karty regułami z Twoich folderów albo z pomocą AI i usuwaj duplikaty.
Rules|Правила|Reguły
Taken from tabs you already keep together. Adding them moves matching tabs now and later; saved addresses and tabs you moved by hand stay put.|На основі вкладок, які вже лежать разом. Додані правила переміщують відповідні вкладки зараз і надалі; збережені адреси та вкладки, переміщені вручну, лишаються на місці.|Na podstawie kart, które już są razem. Dodane reguły przenoszą pasujące karty teraz i później; zapisane adresy i karty przeniesione ręcznie zostają na miejscu.
No suggestions right now. They appear when two or more tabs in one folder share a domain or address part no other folder uses.|Наразі пропозицій немає. Вони з’являються, коли дві чи більше вкладок однієї теки мають спільний домен або частину адреси, яких не використовує жодна інша тека.|Brak sugestii. Pojawiają się, gdy co najmniej dwie karty jednego folderu mają wspólną domenę lub część adresu, której nie używa żaden inny folder.
Add rules ({0})|Додати правила ({0})|Dodaj reguły ({0})
Rules added: {0}|Додано правил: {0}|Dodane reguły: {0}
Suggested rules|Запропоновані правила|Proponowane reguły
Shared by tabs in this folder and by no tab elsewhere. Adding opens a preview.|Спільні для вкладок цієї теки й відсутні в інших. Додавання відкриває попередній перегляд.|Wspólne dla kart w tym folderze i nieużywane nigdzie indziej. Dodanie otwiera podgląd.
Add|Додати|Dodaj
{0} suggested|Запропоновано: {0}|Sugerowane: {0}
Sleep all pinned|Приспати всі закріплені|Uśpij wszystkie przypięte
Save & close all pinned|Зберегти й закрити всі закріплені|Zapisz i zamknij wszystkie przypięte
The full source code is public on GitHub under the MIT licence. Anyone can download it, build it, study it and modify it for free. Bug reports and focused pull requests are welcome.|Повний вихідний код відкритий на GitHub за ліцензією MIT. Кожен може безкоштовно завантажити, зібрати, вивчити та змінити його. Повідомлення про помилки та сфокусовані pull request вітаються.|Pełny kod źródłowy jest publiczny na GitHub na licencji MIT. Każdy może bezpłatnie go pobrać, zbudować, przestudiować i zmodyfikować. Zgłoszenia błędów i konkretne pull requesty są mile widziane.
Sleep unused tabs|Присипляти невикористані вкладки|Usypiaj nieużywane karty
Unload open tabs nobody looked at for this long; they reload when opened.|Вивантажувати відкриті вкладки, на які ніхто не дивився стільки часу; вони перезавантажаться при відкритті.|Wyładowuj otwarte karty, na które nikt nie patrzył tak długo; wczytają się ponownie po otwarciu.
The tab you are viewing, tabs playing sound and tabs set to Never sleep stay loaded. Chrome keeps the tab and its address; only the page is unloaded.|Вкладка, яку ви переглядаєте, вкладки зі звуком і вкладки з «Не присипляти» лишаються завантаженими. Chrome зберігає вкладку та її адресу; вивантажується лише сторінка.|Karta, którą oglądasz, karty odtwarzające dźwięk i karty z „Nie usypiaj” pozostają wczytane. Chrome zachowuje kartę i jej adres; wyładowana jest tylko strona.
Sleep tabs unused for|Присипляти вкладки, невикористані протягом|Usypiaj karty nieużywane przez
After {0} h|Через {0} год|Po {0} godz.
After {0} min|Через {0} хв|Po {0} min
Save & close stale tabs|Зберігати й закривати застарілі вкладки|Zapisuj i zamykaj nieużywane karty
Open tabs untouched for this long are saved and closed, once an hour.|Відкриті вкладки, до яких не торкалися стільки часу, зберігаються й закриваються раз на годину.|Otwarte karty nietknięte tak długo są zapisywane i zamykane raz na godzinę.
The saved link stays where the tab was and reopens at its saved address. The tab you are viewing, pinned tabs, tabs playing sound and tabs set to Keep open are left open. Off by default.|Збережене посилання лишається на місці вкладки й відкривається за збереженою адресою. Вкладка, яку ви переглядаєте, закріплені вкладки, вкладки зі звуком і вкладки з «Не закривати» лишаються відкритими. Типово вимкнено.|Zapisany link zostaje w miejscu karty i otwiera się pod zapisanym adresem. Karta, którą oglądasz, przypięte karty, karty z dźwiękiem i karty z „Nie zamykaj” pozostają otwarte. Domyślnie wyłączone.
Save and close tabs unused for|Зберігати й закривати вкладки, невикористані протягом|Zapisuj i zamykaj karty nieużywane przez
Switch to an open copy|Переходити до відкритої копії|Przełączaj do otwartej kopii
Opening a saved link whose address is already open switches to that tab instead of opening a second one.|Відкриття збереженого посилання, адреса якого вже відкрита, переходить до тієї вкладки замість відкриття другої.|Otwarcie zapisanego linku, którego adres jest już otwarty, przełącza do tej karty zamiast otwierać drugą.
Prevent duplicates|Не створювати дублікатів|Zapobiegaj duplikatom
A page you open that is already open or saved in the tree goes to that tab and its workspace instead of opening a second copy.|Сторінка, яка вже відкрита або збережена в дереві, відкривається в тій вкладці та її просторі замість другої копії.|Strona, która jest już otwarta lub zapisana w drzewie, otwiera się w tamtej karcie i jej obszarze zamiast drugiej kopii.
Works for links, bookmarks, pages opened from other apps and addresses typed in a new tab. An open copy is shown and the new tab closes; a saved link becomes the new tab, in its own folder. Duplicate tab, pinned tabs, archived folders and tabs Chrome restores at startup are left alone. Turn off to open every page as a new tab next to the one it came from.|Працює для посилань, закладок, сторінок з інших програм і адрес, введених у новій вкладці. Відкриту копію буде показано, а нова вкладка закриється; збережене посилання стає новою вкладкою у своїй теці. «Дублювати вкладку», закріплені вкладки, архівні теки та вкладки, які Chrome відновлює під час запуску, не зачіпаються. Вимкніть, щоб кожна сторінка відкривалася новою вкладкою поруч із тією, з якої її відкрили.|Działa dla linków, zakładek, stron otwieranych z innych aplikacji i adresów wpisanych w nowej karcie. Otwarta kopia zostaje pokazana, a nowa karta się zamyka; zapisany link staje się nową kartą we własnym folderze. „Duplikuj kartę”, przypięte karty, zarchiwizowane foldery i karty przywracane przez Chrome przy starcie pozostają bez zmian. Wyłącz, aby każda strona otwierała się w nowej karcie obok tej, z której ją otwarto.
Nest by opener|Вкладати за джерелом|Zagnieżdżaj według źródła
Indent a tab under the tab it was opened from.|Зсувати вкладку під вкладку, з якої її відкрито.|Wcinaj kartę pod kartą, z której została otwarta.
The tree already places a new tab next to the tab it came from. With this on, the row is also indented with a small arrow while both stay in the same folder.|Дерево вже ставить нову вкладку поруч із вкладкою, з якої вона з’явилася. З цією опцією рядок ще й зсувається зі стрілкою, доки обидві лишаються в одній теці.|Drzewo już umieszcza nową kartę obok karty, z której pochodzi. Z tą opcją wiersz jest też wcięty ze strzałką, dopóki obie pozostają w tym samym folderze.
Unbound commands you can give a key there: open the side panel, save & close the current tab, sleep the other tabs in the window, show the current tab in the tree, next and previous workspace.|Команди без клавіш, яким можна призначити клавішу там: відкрити бічну панель, зберегти й закрити поточну вкладку, приспати інші вкладки вікна, показати поточну вкладку в дереві, наступний і попередній простір.|Polecenia bez skrótu, którym możesz tam przypisać klawisz: otwórz panel boczny, zapisz i zamknij bieżącą kartę, uśpij pozostałe karty okna, pokaż bieżącą kartę w drzewie, następny i poprzedni obszar.
Open keyboard shortcuts|Відкрити комбінації клавіш|Otwórz skróty klawiszowe
Share as text|Поділитися як текстом|Udostępnij jako tekst
Copied|Скопійовано|Skopiowano
Copy links|Копіювати посилання|Kopiuj linki
Copy as Markdown|Копіювати як Markdown|Kopiuj jako Markdown
Download HTML|Завантажити HTML|Pobierz HTML
Automatic snapshots|Автоматичні знімки|Migawki automatyczne
The whole library is copied every 15 minutes when something changed; the last 8 copies are kept. Restoring adds the copy next to your current workspaces.|Уся бібліотека копіюється кожні 15 хвилин, якщо щось змінилося; зберігаються останні 8 копій. Відновлення додає копію поруч із поточними просторами.|Cała biblioteka jest kopiowana co 15 minut, gdy coś się zmieniło; zachowywanych jest ostatnich 8 kopii. Przywrócenie dodaje kopię obok bieżących obszarów.
No automatic snapshot yet.|Автоматичних знімків ще немає.|Nie ma jeszcze migawki automatycznej.
{0} unused tabs were saved and closed.|Невикористаних вкладок збережено й закрито: {0}.|Zapisano i zamknięto nieużywane karty: {0}.
Opened from the tab above|Відкрито з вкладки вище|Otwarta z karty powyżej
Has notes|Має нотатки|Ma notatki
Windows|Вікна|Okna
Open windows|Відкриті вікна|Otwarte okna
Main window|Головне вікно|Okno główne
focused|у фокусі|aktywne
{0} tabs|Вкладок: {0}|Kart: {0}
Dismiss|Сховати|Ukryj
Behaviour settings|Налаштування поведінки|Ustawienia zachowania
Menu for {0}|Меню: {0}|Menu: {0}
Right-click any item, or press its ⋯ button, for pin, notes, rules and more.|Клацніть правою кнопкою на будь-якому елементі або натисніть його ⋯, щоб закріпити, додати нотатки, правила тощо.|Kliknij prawym przyciskiem dowolny element lub naciśnij jego ⋯, aby przypiąć, dodać notatki, reguły i więcej.
Dismiss hint|Закрити підказку|Zamknij podpowiedź
Undo|Скасувати|Cofnij
Moved.|Переміщено.|Przeniesiono.
Deleted.|Видалено.|Usunięto.
Archived.|Архівовано.|Zarchiwizowano.
Restored from archive.|Відновлено з архіву.|Przywrócono z archiwum.
Removed.|Видалено.|Usunięto.
Sorted.|Відсортовано.|Posortowano.
Undone.|Скасовано.|Cofnięto.
Redone.|Повторено.|Ponowiono.
Behaviour|Поведінка|Zachowanie
Learn more|Докладніше|Więcej
Folders stay above tabs in every workspace.|Теки лишаються над вкладками в кожному просторі.|Foldery pozostają nad kartami w każdym obszarze.
New and moved-in tabs go below the folders; a tab stays between folders only when you drag it there.|Нові й переміщені вкладки стають під теками; вкладка лишається між теками, лише якщо ви перетягли її туди.|Nowe i przeniesione karty trafiają pod foldery; karta zostaje między folderami tylko wtedy, gdy ją tam przeciągniesz.
Suggest archiving folders that sat unused for this long.|Пропонувати архівувати теки, якими не користувалися стільки часу.|Proponuj archiwizację folderów nieużywanych przez ten czas.
Tabs an AI agent opened and closed itself never stay behind, whatever is chosen here.|Вкладки, які ШІ-агент сам відкрив і закрив, не залишаються в панелі, хоч що тут вибрано.|Karty, które agent AI sam otworzył i zamknął, nigdy nie zostają w panelu, niezależnie od tego wyboru.
Tabs closed in Chrome|Вкладки, закриті в Chrome|Karty zamknięte w Chrome
What stays in the panel when you close a tab in Chrome itself.|Що лишається в панелі, коли ви закриваєте вкладку в самому Chrome.|Co zostaje w panelu, gdy zamkniesz kartę w samym Chrome.
When removed|Коли прибираються|Gdy są usuwane
Each workspace decides in its menu under On close; by default the tab stays as a saved link.|Вирішує кожен простір у своєму меню, пункт «При закритті»; типово вкладка лишається збереженим посиланням.|Decyduje każdy obszar w swoim menu, w opcji zamykania; domyślnie karta zostaje jako zapisany link.
The tab leaves the panel too and goes to Recently removed. Pinned tabs, tabs you marked or kept open, and tabs closed with their whole window stay. Remove, keep saved also keeps links you saved yourself.|Вкладка зникає і з панелі та потрапляє до «Нещодавно видалених». Закріплені вкладки, вкладки з вашими позначками чи «Не закривати» і вкладки, закриті разом з усім вікном, лишаються. «Прибирати, крім збережених» лишає ще й посилання, які ви зберегли самі.|Karta znika też z panelu i trafia do „Ostatnio usuniętych”. Przypięte karty, karty oznaczone przez Ciebie lub „Nie zamykaj” oraz karty zamknięte razem z całym oknem zostają. „Usuwaj oprócz zapisanych” zostawia też linki zapisane przez Ciebie.
As in the workspace|Як у просторі|Jak w obszarze
Remove, keep saved|Прибирати, крім збережених|Usuwaj oprócz zapisanych
Remove always|Завжди прибирати|Zawsze usuwaj
Open {0} tabs at once?|Відкрити одразу {0} вкладок?|Otworzyć naraz {0} kart?
Chrome loads all of them together, which can slow the computer down for a while.|Chrome завантажує їх усі разом, і комп'ютер може надовго сповільнитися.|Chrome ładuje je wszystkie razem, co może na dłużej spowolnić komputer.
Open {0} tabs|Відкрити вкладки: {0}|Otwórz karty: {0}
Clear tabs without a folder|Очистити вкладки без теки|Wyczyść karty bez folderu
Closes open tabs and removes saved links that are in no folder or subfolder. Pinned tabs, folders and everything in them stay.|Закриває відкриті вкладки і видаляє збережені посилання, які не лежать у жодній теці чи підтеці. Закріплені вкладки, теки і все в них залишаються.|Zamyka otwarte karty i usuwa zapisane linki, które nie są w żadnym folderze ani podfolderze. Przypięte karty, foldery i ich zawartość zostają.
Where to clear|Де очистити|Gdzie wyczyścić
Removed: {0}. Undo in the panel brings the links back.|Видалено: {0}. «Скасувати» в панелі поверне посилання.|Usunięto: {0}. „Cofnij” w panelu przywróci linki.
Open tabs: {0} · saved links: {1}|Відкриті вкладки: {0} · збережені посилання: {1}|Otwarte karty: {0} · zapisane linki: {1}
No tabs without a folder.|Вкладок без теки немає.|Brak kart bez folderu.
Marked entries that stay: {0} (notes, name, icon, status, favorite, Keep open).|Позначені записи, що залишаться: {0} (нотатки, назва, іконка, статус, обране, «Не закривати»).|Oznaczone wpisy, które zostaną: {0} (notatki, nazwa, ikona, status, ulubione, „Nie zamykaj”).
Clear {0}…|Очистити: {0}…|Wyczyść: {0}…
Clear {0}|Очистити: {0}|Wyczyść: {0}
Undo brings all of them back as saved links. Forms and page history of closed tabs cannot be restored.|«Скасувати» поверне їх усі як збережені посилання. Форми та історію сторінок закритих вкладок відновити не можна.|„Cofnij” przywróci je wszystkie jako zapisane linki. Formularzy i historii zamkniętych kart nie da się przywrócić.
Repeated folders|Повторені теки|Powtórzone foldery
Repeated folders: {0}|Повторені теки: {0}|Powtórzone foldery: {0}
These folders at the top repeat ones you keep elsewhere. Their tabs go back into the original folders, and links already there are not doubled. No tab closes.|Ці теки вгорі повторюють ті, що вже є в іншому місці. Їхні вкладки повернуться в початкові теки, а посилання, які там уже є, не подвояться. Жодна вкладка не закриється.|Te foldery na górze powtarzają te, które masz gdzie indziej. Ich karty wrócą do oryginalnych folderów, a linki, które już tam są, nie zostaną podwojone. Żadna karta się nie zamknie.
Put folders back: {0}|Повернути теки: {0}|Przywróć foldery: {0}
The folders changed since this list was made. Check it again.|Теки змінилися, відколи складено цей список. Перевірте ще раз.|Foldery zmieniły się od utworzenia tej listy. Sprawdź ponownie.
Open all tasks|Перейти до всіх завдань|Otwórz wszystkie zadania
Open all habits|Перейти до всіх звичок|Otwórz wszystkie nawyki
Sound|Звук|Dźwięk
chrome.runtime.sendNativeMessage is unavailable; reload the extension.|chrome.runtime.sendNativeMessage недоступний; перезавантажте розширення.|chrome.runtime.sendNativeMessage jest niedostępne; przeładuj rozszerzenie.
What is recorded|Що записується|Co jest rejestrowane
Only the active HTTP(S) tab in the focused Chrome window counts. Background tabs, incognito, other apps, idle and locked time are left out.|Враховується лише активна HTTP(S)-вкладка у вікні Chrome у фокусі. Фонові вкладки, інкогніто, інші застосунки, простій і заблокований екран не враховуються.|Liczy się tylko aktywna karta HTTP(S) w aktywnym oknie Chrome. Karty w tle, incognito, inne aplikacje, bezczynność i zablokowany ekran są pomijane.
The address this tab returns to after it closes.|Адреса, до якої вкладка повертається після закриття.|Adres, do którego karta wraca po zamknięciu.
Save & close {0}|Зберегти й закрити {0}|Zapisz i zamknij {0}
Close {0}|Закрити {0}|Zamknij {0}
Nothing to undo.|Нічого скасовувати.|Nie ma czego cofnąć.
Undo · Ctrl+Z|Скасувати · Ctrl+Z|Cofnij · Ctrl+Z
Open quick search with {0}. Change extension shortcuts in Chrome → Extensions → Keyboard shortcuts.|Швидкий пошук відкривається через {0}. Змінити комбінації клавіш розширення можна в Chrome → Розширення → Комбінації клавіш.|Szybkie wyszukiwanie otwiera {0}. Skróty rozszerzenia zmienisz w Chrome → Rozszerzenia → Skróty klawiszowe.
Set up AI|Налаштувати ШІ|Skonfiguruj AI
Set up AI in Settings → AI to search by meaning.|Налаштуйте ШІ в Налаштування → ШІ, щоб шукати за змістом.|Skonfiguruj AI w Ustawienia → AI, aby szukać według znaczenia.
Browser storage is full. Export a backup, then empty Recently removed or delete old snapshots.|Сховище браузера заповнене. Експортуйте резервну копію, потім очистьте «Нещодавно видалені» або видаліть старі знімки.|Pamięć przeglądarki jest pełna. Wyeksportuj kopię zapasową, a potem opróżnij „Ostatnio usunięte” lub usuń stare migawki.
About|Інфо|Info
About Side Buddy Manager|Про Side Buddy Manager|O Side Buddy Manager
Version {0}|Версія {0}|Wersja {0}
A local home for your tabs, projects and saved links. No account, no server, no tracking: everything stays in this browser profile.|Локальний дім для ваших вкладок, проєктів і збережених посилань. Без облікового запису, сервера чи стеження: усе залишається в цьому профілі браузера.|Lokalny dom dla Twoich kart, projektów i zapisanych linków. Bez konta, serwera i śledzenia: wszystko zostaje w tym profilu przeglądarki.
Open source|Відкритий код|Otwarty kod źródłowy
The full source code is public on GitHub. Anyone can download it, build it, study it and modify it for free. Bug reports and focused pull requests are welcome.|Повний вихідний код відкритий на GitHub. Кожен може безкоштовно завантажити, зібрати, вивчити та змінити його. Повідомлення про помилки та сфокусовані pull request вітаються.|Pełny kod źródłowy jest publiczny na GitHub. Każdy może bezpłatnie go pobrać, zbudować, przestudiować i zmodyfikować. Zgłoszenia błędów i konkretne pull requesty są mile widziane.
Source code on GitHub|Вихідний код на GitHub|Kod źródłowy na GitHubie
Report a bug or request a feature|Повідомити про помилку або запропонувати функцію|Zgłoś błąd lub zaproponuj funkcję
GitHub issues|Issues на GitHub|Zgłoszenia na GitHubie
What changed in each version|Що змінилося в кожній версії|Co zmieniło się w każdej wersji
Changelog|Журнал змін|Lista zmian
About the author|Про автора|O autorze
Made by Oleksandr Dzisiak (SanekxArcs), a front-end developer from Ukraine who builds small tools that make everyday work calmer. This extension started as a personal fix for tab overload and grew into a project shared with everyone.|Створив Олександр Дзісяк (SanekxArcs), фронтенд-розробник з України, який робить невеликі інструменти, що роблять щоденну роботу спокійнішою. Це розширення почалося як особисте рішення проблеми надлишку вкладок і виросло в проєкт, яким ділюся з усіма.|Stworzył Oleksandr Dzisiak (SanekxArcs), front-end developer z Ukrainy, który tworzy małe narzędzia ułatwiające codzienną pracę. To rozszerzenie zaczęło się jako osobiste rozwiązanie problemu nadmiaru kart i wyrosło na projekt udostępniony wszystkim.
More projects by the author|Інші проєкти автора|Więcej projektów autora
Support the project|Підтримати проєкт|Wesprzyj projekt
The extension is free and will stay free. If it saves you time, you can leave a tip. Thank you!|Розширення безкоштовне і таким залишиться. Якщо воно економить ваш час, ви можете залишити чайові. Дякую!|Rozszerzenie jest bezpłatne i takie pozostanie. Jeśli oszczędza Twój czas, możesz zostawić napiwek. Dziękuję!
Leave a tip|Залишити чайові|Zostaw napiwek
Leaves the list in a moment. Click to take it back.|Зараз зникне зі списку. Клацніть, щоб повернути.|Za chwilę zniknie z listy. Kliknij, aby cofnąć.
Export today history for Claude (JSON)|Експортувати історію за сьогодні для Claude (JSON)|Eksportuj dzisiejszą historię dla Claude (JSON)
Today export uses your local date, regardless of the selected day, and includes the current interval. Nothing is sent automatically.|Експорт за сьогодні використовує вашу локальну дату незалежно від вибраного дня та включає поточний інтервал. Нічого не надсилається автоматично.|Dzisiejszy eksport używa lokalnej daty niezależnie od wybranego dnia i zawiera bieżący przedział czasu. Nic nie jest wysyłane automatycznie.
Export full history for Claude (JSON)|Експортувати всю історію для Claude (JSON)|Eksportuj całą historię dla Claude (JSON)
Downloads all retained days, recorded URLs and titles, time rules, tracker settings and saved AI recaps. Nothing is sent automatically. Deleted or expired history is not available. Review this private file before uploading it to Claude.|Завантажує всі збережені дні, записані URL і заголовки, правила часу, налаштування обліку та збережені ШІ-підсумки. Нічого не надсилається автоматично. Видалена або прострочена історія недоступна. Перевірте цей приватний файл перед завантаженням у Claude.|Pobiera wszystkie zachowane dni, zapisane adresy URL i tytuły, reguły czasu, ustawienia rejestru i zapisane podsumowania AI. Nic nie jest wysyłane automatycznie. Usunięta lub wygasła historia jest niedostępna. Sprawdź ten prywatny plik przed przesłaniem go do Claude.
Delete selected folders; keep their tabs and links.|Видалити вибрані теки, зберігши вкладки та посилання.|Usuń zaznaczone foldery, zachowując karty i linki.
Delete selected folders?|Видалити вибрані теки?|Usunąć zaznaczone foldery?
Tabs, links and unselected folders move one level up or to {0}. Open tabs stay open. Routing rules of deleted folders are removed. You can undo this.|Вкладки, посилання та невибрані теки перемістяться на рівень вище або в «{0}». Відкриті вкладки залишаться відкритими. Правила автосортування видалених тек буде видалено. Це можна скасувати.|Karty, linki i niezaznaczone foldery przejdą poziom wyżej lub do „{0}”. Otwarte karty pozostaną otwarte. Reguły przenoszenia usuniętych folderów zostaną usunięte. Możesz to cofnąć.
Delete selected|Видалити вибрані|Usuń zaznaczone
Select only empty folders without routing rules.|Виберіть лише порожні теки без правил автосортування.|Wybierz tylko puste foldery bez reguł przenoszenia.
There is nothing inside.|Усередині нічого немає.|W środku nic nie ma.
Move to workspace root|Перемістити в корінь простору|Przenieś do katalogu głównego obszaru
Tracked today|Відстежено сьогодні|Śledzono dzisiaj
Selection controls|Дії з вибраним|Działania zaznaczenia
Choose an existing project folder.|Виберіть наявну теку проєкту.|Wybierz istniejący folder projektu.
Review this sign-in address in the saved address settings before reopening it.|Перед відкриттям перевірте цю адресу входу в налаштуваннях збереженої адреси.|Przed ponownym otwarciem sprawdź ten adres logowania w ustawieniach zapisanego adresu.
Confirm that you want to keep this sign-in address.|Підтвердьте збереження цієї адреси входу.|Potwierdź zachowanie tego adresu logowania.
Compact|Компактно|Kompaktowo
Compact timeline|Компактна хронологія|Kompaktowa oś czasu
Recap covers activity through {0}|Підсумок охоплює активність до {0}|Podsumowanie obejmuje aktywność do {0}
Coverage unknown for this older recap.|Для цього старого підсумку межі охоплення невідомі.|Zakres tego starszego podsumowania jest nieznany.
New activity or settings changes · regenerate recap|Нова активність або зміни налаштувань · оновіть підсумок|Nowa aktywność lub zmiana ustawień · odśwież podsumowanie
Recap language|Мова підсумку|Język podsumowania
Independent of the interface language.|Не залежить від мови інтерфейсу.|Niezależny od języka interfejsu.
Diagnostics downloaded. Contains counts only, without credentials or browsing content.|Діагностику завантажено. Лише кількості, без ключів та вмісту переглядів.|Diagnostyka pobrana. Tylko liczby, bez kluczy i treści przeglądania.
Share diagnostics|Поділитися діагностикою|Udostępnij diagnostykę
Edit saved address|Змінити збережену адресу|Edytuj zapisany adres
Address|Адреса|Adres
This looks like a temporary sign-in address. Choose the application page or explicitly keep this address.|Схоже на тимчасову адресу входу. Виберіть сторінку застосунку або явно залиште цю адресу.|To wygląda na tymczasowy adres logowania. Wybierz stronę aplikacji lub świadomie zachowaj ten adres.
Keep this sign-in address|Залишити цю адресу входу|Zachowaj ten adres logowania
Folder timing|Час тек|Czas folderów
Working on|Працюю над|Pracuję nad
Automatic · tab folder|Автоматично · тека вкладки|Automatycznie · folder karty
Tracking paused|Відстеження призупинено|Śledzenie wstrzymane
Shared tabs count toward this folder until you switch back to Automatic.|Спільні вкладки враховуються в цій теці, доки ви не повернетеся до «Автоматично».|Wspólne karty liczą się do tego folderu, dopóki nie wrócisz do „Automatycznie”.
Time follows each tab’s folder.|Час враховується за текою кожної вкладки.|Czas jest przypisywany do folderu każdej karty.
Recent folders|Недавні теки|Ostatnie foldery
Choose a recent folder to reveal its tabs.|Виберіть недавню теку, щоб показати її вкладки.|Wybierz ostatni folder, aby pokazać jego karty.
Bottom menu|Нижнє меню|Dolne menu
Top menu|Верхнє меню|Górne menu
Menu position|Розташування меню|Położenie menu
Where the bar with views, search and settings sits in the panel.|Де в панелі стоїть смуга з розділами, пошуком і налаштуваннями.|Gdzie w panelu znajduje się pasek z widokami, wyszukiwaniem i ustawieniami.
Top|Зверху|U góry
Bottom|Знизу|Na dole
Menu at the top|Меню зверху|Menu u góry
Menu at the bottom|Меню знизу|Menu na dole
You can also right-click the bar to move it.|Також можна клацнути смугу правою кнопкою, щоб перемістити її.|Możesz też kliknąć pasek prawym przyciskiem, aby go przenieść.
Right-click the bar to move it to the top or the bottom of the panel.|Клацніть смугу правою кнопкою, щоб перемістити її вгору або вниз панелі.|Kliknij pasek prawym przyciskiem, aby przenieść go na górę lub na dół panelu.
More actions|Інші дії|Więcej działań
New folder at root|Нова тека в корені|Nowy folder w katalogu głównym
Create in|Створити в|Utwórz w
Workspace root|Корінь робочого простору|Główny folder obszaru
A folder with this name already exists here.|Тека з такою назвою тут уже існує.|Folder o tej nazwie już tu istnieje.
Today in this project|Сьогодні в цьому проєкті|Dzisiaj w tym projekcie
Observed foreground browser time only.|Лише спостережений час у браузері на передньому плані.|Tylko zaobserwowany czas przeglądarki na pierwszym planie.
Language|Мова|Język
Appearance|Вигляд|Wygląd
AI|ШІ|AI
Search|Пошук|Szukaj
Workspaces|Робочі простори|Obszary robocze
Statuses|Статуси|Statusy
Data|Дані|Dane
Dark|Темна|Ciemny
Black|Чорна|Czarny
Blue|Синя|Niebieski
Red|Червона|Czerwony
Beige|Бежева|Beżowy
AMOLED|AMOLED|AMOLED
30 days|30 днів|30 dni
7 days|7 днів|7 dni
90 days|90 днів|90 dni
A fresh workspace|Новий робочий простір|Nowy obszar roboczy
A separate space for your next project.|Окремий простір для наступного проєкту.|Osobne miejsce na kolejny projekt.
AI activity summary|ШІ-підсумок активності|Podsumowanie aktywności AI
AI group|ШІ-групування|Grupuj z AI
AI grouping|Групування за допомогою ШІ|Grupowanie z AI
AI grouping scope|Область ШІ-групування|Zakres grupowania AI
AI recap data preview|Перегляд даних для ШІ-підсумку|Podgląd danych podsumowania AI
AI runs only when you request it. Grouping sends open-tab titles, URLs and folder metadata to Google Gemini. AI search sends up to 2,000 items from the selected filter. Page contents, cookies and browsing history are not read.|ШІ працює лише за вашим запитом. Групування надсилає Google Gemini назви й адреси відкритих вкладок та метадані тек. ШІ-пошук надсилає до 2000 елементів вибраного фільтра. Вміст сторінок, cookies та історія браузера не зчитуються.|AI działa tylko na żądanie. Grupowanie wysyła do Google Gemini tytuły i adresy otwartych kart oraz metadane folderów. Wyszukiwanie AI wysyła do 2000 elementów wybranego filtra. Treść stron, pliki cookie i historia przeglądarki nie są odczytywane.
AI search settings|Налаштування ШІ-пошуку|Ustawienia wyszukiwania AI
AI settings|Налаштування ШІ|Ustawienia AI
AI: {0}/{1} items|ШІ: {0}/{1} елементів|AI: {0}/{1} elementów
Activity day|День активності|Dzień aktywności
Activity has a separate backup from your tab workspaces.|Активність має окрему резервну копію від робочих просторів.|Aktywność ma osobną kopię zapasową niż obszary robocze.
Activity retention|Зберігання активності|Przechowywanie aktywności
Activity tracker|Облік активності|Rejestr aktywności
Add a folder to start. Your open tabs are in {0}.|Почніть із нової теки. Відкриті вкладки містяться в «{0}».|Zacznij od nowego folderu. Otwarte karty są w „{0}”.
Add rule|Додати правило|Dodaj regułę
Add status|Додати статус|Dodaj status
Add time rule|Додати правило часу|Dodaj regułę czasu
Address without query or fragment|Адреса без параметрів і фрагмента|Adres bez parametrów i fragmentu
All full links|Усі повні адреси|Wszystkie pełne adresy
All workspaces and windows|Усі простори та вікна|Wszystkie obszary i okna
Already in|Уже в|Już w
Analyze again|Проаналізувати ще раз|Analizuj ponownie
Analyze tabs|Проаналізувати вкладки|Analizuj karty
Appearance settings|Налаштування вигляду|Ustawienia wyglądu
Applied instantly to the panel and search. Saved on this browser.|Одразу застосовується до панелі й пошуку. Зберігається в цьому браузері.|Stosowane od razu w panelu i wyszukiwaniu. Zapisywane w tej przeglądarce.
Keep square cells|Зберігати квадратні клітинки|Zachowaj kwadratowe komórki
Off: stretch cells across the panel with a fixed height.|Вимкнено: розтягувати клітинки на ширину панелі зі сталою висотою.|Wyłączone: rozciągaj komórki na szerokość panelu ze stałą wysokością.
Decrease columns|Зменшити кількість колонок|Zmniejsz liczbę kolumn
Increase columns|Збільшити кількість колонок|Zwiększ liczbę kolumn
Decrease rows|Зменшити кількість рядків|Zmniejsz liczbę wierszy
Increase rows|Збільшити кількість рядків|Zwiększ liczbę wierszy
Restore previous settings|Відновити попередні налаштування|Przywróć poprzednie ustawienia
Changes save automatically. Restore returns to the settings from when this menu opened.|Зміни зберігаються автоматично. Відновлення повертає налаштування на момент відкриття цього меню.|Zmiany zapisują się automatycznie. Przywracanie wraca do ustawień z chwili otwarcia tego menu.
Apply grid|Застосувати сітку|Zastosuj siatkę
Apply rules now|Застосувати правила|Zastosuj reguły teraz
Apply selected groups|Застосувати вибрані групи|Zastosuj wybrane grupy
Apply AI group {0}|Застосувати ШІ-групу {0}|Zastosuj grupę AI {0}
Archive|Архів|Archiwum
Recent|Недавні|Ostatnie
Archive folder|Архівувати теку|Archiwizuj folder
Archive in {0}|Архів у {0}|Archiwum w {0}
Archived folders|Архівовані теки|Zarchiwizowane foldery
Ask|Запитувати|Pytaj
Ask AI|Запитати ШІ|Zapytaj AI
Ask keeps closed links in Pending until you decide.|Закриті посилання очікуватимуть на ваше рішення.|Zamknięte linki czekają na Twoją decyzję.
Ask keeps closures pending for your decision. Save keeps a link to reopen; Remove clears unsaved entries. Tabs with a saved address stay.|«Запитувати» залишає закриті вкладки на розгляд. «Зберігати» лишає посилання, «Видаляти» прибирає незбережені записи. Вкладки зі збереженою адресою залишаються.|„Pytaj” pozostawia zamknięte karty do decyzji. „Zapisuj” zachowuje link, „Usuwaj” usuwa niezapisane wpisy. Karty z zapisanym adresem zostają.
At saved address|На збереженій адресі|Pod zapisanym adresem
Auto-routing rules|Правила автосортування|Reguły automatycznego przenoszenia
Automatic routing|Автосортування|Automatyczne przenoszenie
Automatic tracking|Автоматичний облік|Automatyczne rejestrowanie
Automatically follows active tabs; click to locate again|Стежить за активною вкладкою; натисніть, щоб знайти її|Śledzi aktywną kartę; kliknij, aby znaleźć ją ponownie
Away from saved address|Поза збереженою адресою|Poza zapisanym adresem
Moved away · return to saved address|Вкладка пішла з адреси · повернутися до збереженої|Karta odeszła · wróć do zapisanego adresu
Back up your workspaces, saved tabs, folders and routing rules. API keys and appearance preferences stay on this browser.|Резервна копія просторів, вкладок, тек і правил. API-ключі та вигляд залишаються в цьому браузері.|Kopia obszarów, zapisanych kart, folderów i reguł. Klucze API i wygląd pozostają w tej przeglądarce.
Bookmark|Закладка|Zakładka
Bookmark access is off|Доступ до закладок вимкнено|Dostęp do zakładek jest wyłączony
Bookmarks|Закладки|Zakładki
Bookmarks on|Закладки увімкнено|Zakładki włączone
Browse saved days|Переглянути збережені дні|Przeglądaj zapisane dni
By domain|За доменом|Według domeny
Cancel|Скасувати|Anuluj
Cancel edit|Скасувати редагування|Anuluj edycję
Change status for {0}|Змінити статус для {0}|Zmień status dla {0}
Choose what to record. New installations start paused. Existing recording choices are preserved until you change them.|Виберіть, що записувати. Нове встановлення починає з паузи. Попередні налаштування зберігаються, доки ви їх не зміните.|Wybierz, co rejestrować. Nowa instalacja zaczyna od pauzy. Dotychczasowe ustawienia pozostają do czasu ich zmiany.
Chrome groups|Групи Chrome|Grupy Chrome
Chrome groups are created separately per window. Pinned tabs are left out and stay in the pin bar. Tabs are never put into a folder named after their workspace. Saved addresses stay intact.|Групи Chrome створюються окремо для кожного вікна. Закріплені вкладки не беруть участі й лишаються в панелі закріплених. Вкладки ніколи не складаються в теку з назвою їхнього простору. Збережені адреси не змінюються.|Grupy Chrome są tworzone osobno dla każdego okna. Przypięte karty są pomijane i zostają na pasku przypiętych. Karty nigdy nie trafiają do folderu nazwanego jak ich obszar. Zapisane adresy pozostają bez zmian.
Suggest rules with AI|Запропонувати правила за допомогою ШІ|Zaproponuj reguły z pomocą AI
Gemini reads folder names and the titles and addresses of their tabs, and proposes rules for each folder. A rule is shown only if it matches tabs of its folder and none in another folder.|Gemini читає назви тек і заголовки та адреси їхніх вкладок і пропонує правила для кожної теки. Правило показується, лише якщо воно підходить вкладкам своєї теки й жодній вкладці в іншій теці.|Gemini czyta nazwy folderów oraz tytuły i adresy ich kart i proponuje reguły dla każdego folderu. Reguła jest pokazywana tylko wtedy, gdy pasuje do kart swojego folderu i do żadnej karty w innym folderze.
Gemini suggested {0} new rules and repeated {1} you already have.|Gemini запропонував нових правил: {0}, а ще {1} повторюють наявні.|Gemini zaproponował nowych reguł: {0}, a {1} powtarza istniejące.
Gemini only repeated rules you already have. Nothing new to add.|Gemini лише повторив правила, які вже є. Нового нічого додати.|Gemini tylko powtórzył reguły, które już masz. Nie ma nic nowego do dodania.
Already exists|Вже існує|Już istnieje
Repeats a rule this folder has|Повторює правило цієї теки|Powtarza regułę tego folderu
Existing folder|Наявна тека|Istniejący folder
Moves {0} tabs into this existing folder.|Переносить вкладки ({0}) у цю наявну теку.|Przenosi karty ({0}) do tego istniejącego folderu.
Creates this folder and moves {0} tabs into it.|Створює цю теку й переносить у неї вкладки ({0}).|Tworzy ten folder i przenosi do niego karty ({0}).
New rules: {0}|Нові правила: {0}|Nowe reguły: {0}
Already in place, not added again: {0}|Вже є, повторно не додаються: {0}|Już są, nie zostaną dodane ponownie: {0}
already exists|вже існує|już istnieje
repeats a rule this folder has|повторює правило цієї теки|powtarza regułę tego folderu
Gemini found no safe rules to add.|Gemini не знайшов безпечних правил для додавання.|Gemini nie znalazł bezpiecznych reguł do dodania.
{0} tabs · +{1} loose|Вкладок: {0} · +{1} без теки|Kart: {0} · +{1} bez folderu
Create folders first: rules route tabs into folders.|Спершу створіть теки: правила розкладають вкладки по теках.|Najpierw utwórz foldery: reguły kierują karty do folderów.
AI returned invalid rule suggestions. Nothing was added.|ШІ повернув недійсні пропозиції правил. Нічого не додано.|AI zwróciło nieprawidłowe propozycje reguł. Nic nie dodano.
The library is too large for one AI request. Archive some folders and try again.|Бібліотека завелика для одного запиту до ШІ. Заархівуйте кілька тек і спробуйте ще раз.|Biblioteka jest za duża na jedno zapytanie AI. Zarchiwizuj kilka folderów i spróbuj ponownie.
Clear all activity…|Очистити всю активність…|Wyczyść całą aktywność…
Clear this day|Очистити цей день|Wyczyść ten dzień
Client work|Робота для клієнта|Praca dla klienta
Close|Закрити|Zamknij
Close and remove tab|Закрити й видалити вкладку|Zamknij i usuń kartę
Close item details|Закрити властивості|Zamknij szczegóły
Close search|Закрити пошук|Zamknij wyszukiwanie
Close · saved address stays|Закрити · збережена адреса лишається|Zamknij · zapisany adres zostaje
Closed tab|Закрита вкладка|Zamknięta karta
Collapse URL|Згорнути адресу|Zwiń adres
Collapse folder|Згорнути теку|Zwiń folder
Color|Колір|Kolor
Color follows status|Колір за статусом|Kolor według statusu
Columns|Стовпці|Kolumny
Configure pinned grid|Налаштувати сітку закріплених|Ustaw siatkę przypiętych
Confirm routing|Підтвердити переміщення|Potwierdź przenoszenie
Counts only the active HTTP(S) tab in the focused Chrome window. Background tabs, incognito, other apps, idle and locked time are excluded. Enable recording when you need it.|Враховується лише активна HTTP(S)-вкладка у вікні Chrome з фокусом. Фонові вкладки, інкогніто, інші програми, простій і блокування виключені. Вмикайте запис за потреби.|Uwzględnia tylko aktywną kartę HTTP(S) w oknie Chrome z fokusem. Karty w tle, incognito, inne aplikacje, bezczynność i blokada są wykluczone. Włączaj zapis w razie potrzeby.
Create|Створити|Utwórz
Create AI Chrome groups|Створювати групи Chrome за допомогою ШІ|Twórz grupy Chrome z AI
Create AI routing rules|Створювати правила за допомогою ШІ|Twórz reguły z AI
Create Chrome tab groups|Створювати групи вкладок Chrome|Twórz grupy kart Chrome
Create routing rules|Створювати правила автосортування|Twórz reguły przenoszenia
Custom icon|Власна піктограма|Własna ikona
Custom name|Власна назва|Własna nazwa
Data settings|Налаштування даних|Ustawienia danych
Day recap|Підсумок дня|Podsumowanie dnia
Default: Gemini 3.5 Flash-Lite. Load models to add other choices, then save your selection.|Типово: Gemini 3.5 Flash-Lite. Завантажте список моделей для інших варіантів і збережіть вибір.|Domyślnie: Gemini 3.5 Flash-Lite. Wczytaj modele, aby dodać inne opcje, i zapisz wybór.
Delete|Видалити|Usuń
Delete & keep contents|Видалити, зберігши вміст|Usuń, zachowując zawartość
Delete all activity|Видалити всю активність|Usuń całą aktywność
Delete all activity and AI recaps? Recording can continue if enabled.|Видалити всю активність і ШІ-підсумки? Запис може тривати, якщо його ввімкнено.|Usunąć całą aktywność i podsumowania AI? Włączone rejestrowanie może być kontynuowane.
Delete day|Видалити день|Usuń dzień
Delete rule {0}|Видалити правило {0}|Usuń regułę {0}
Delete snapshot {0}|Видалити знімок {0}|Usuń migawkę {0}
Delete status|Видалити статус|Usuń status
Its folders and tabs move to {0}. Open tabs and saved links are kept.|Його теки й вкладки перемістяться в «{0}». Відкриті вкладки та збережені посилання залишаться.|Foldery i karty trafią do „{0}”. Otwarte karty i zapisane linki zostaną.
Destination no longer exists|Місце призначення вже видалено|Miejsce docelowe już nie istnieje
The open tabs of this folder become a Chrome group, one per window.|Відкриті вкладки цієї теки стають групою Chrome, окремою в кожному вікні.|Otwarte karty tego folderu tworzą grupę Chrome, osobną w każdym oknie.
Dismiss error|Приховати помилку|Zamknij błąd
Domain|Домен|Domena
Domain (without https://)|Домен (без https://)|Domena (bez https://)
Domain + subdomains|Домен і піддомени|Domena i subdomeny
Domain only|Лише домен|Tylko domena
Drag {0}|Перетягнути {0}|Przeciągnij {0}
Drop here for workspace root|Перетягніть сюди в корінь простору|Upuść tutaj w katalogu głównym obszaru
Duplicate|Дублювати|Duplikuj
Enable {0}|Увімкнути {0}|Włącz {0}
Excluded activity domains|Виключені з обліку домени|Domeny wykluczone z rejestru
Excluded domains|Виключені домени|Wykluczone domeny
Existing|Наявна|Istniejący
Expand folder|Розгорнути теку|Rozwiń folder
Export|Експорт|Eksport
Export JSON|Експорт JSON|Eksport JSON
Export current workspace|Експорт поточного простору|Eksport bieżącego obszaru
Export this day|Експорт цього дня|Eksport tego dnia
Favorite|Обране|Ulubione
Find a workspace, folder or tab|Знайти простір, теку чи вкладку|Znajdź obszar, folder lub kartę
Finding your tabs…|Шукаємо вкладки…|Szukanie kart…
Folder|Тека|Folder
Folder archive|Архів тек|Archiwum folderów
Folder color|Колір теки|Kolor folderu
Folder colors, icons, statuses, routing rules and Chrome group mapping are in each folder’s menu.|Колір, піктограма, статус, правила та групи Chrome налаштовуються в меню кожної теки.|Kolory, ikony, statusy, reguły i grupy Chrome są w menu każdego folderu.
Folder settings|Налаштування теки|Ustawienia folderu
Folder status|Статус теки|Status folderu
Folder status controls|Керування статусами тек|Zarządzanie statusami folderów
For review|На перевірку|Do sprawdzenia
Forget key|Видалити ключ|Usuń klucz
Forget saved address|Забути збережену адресу|Zapomnij zapisany adres
Full address|Повна адреса|Pełny adres
Gemini API key|API-ключ Gemini|Klucz API Gemini
Gemini model|Модель Gemini|Model Gemini
General settings|Загальні налаштування|Ustawienia ogólne
Go to saved address|Перейти до збереженої адреси|Przejdź do zapisanego adresu
Group activity by|Групувати активність за|Grupuj aktywność według
Group by domain|За доменом|Według domeny
Group by my rules|За моїми правилами|Według moich reguł
Group by folder|За текою|Według folderu
Group name|Назва групи|Nazwa grupy
Group tabs|Групувати вкладки|Grupuj karty
Icon or emoji|Піктограма або емодзі|Ikona lub emoji
Import|Імпорт|Import
Import JSON|Імпорт JSON|Import JSON
Include AI tab {0}|Включити вкладку ШІ {0}|Uwzględnij kartę AI {0}
Include bookmarks|Додати закладки|Uwzględnij zakładki
Include bookmarks alongside tabs, folders and workspaces. Access is optional; your bookmarks are never edited.|Показувати закладки разом із вкладками, теками й просторами. Доступ необов’язковий; закладки ніколи не змінюються.|Pokazuj zakładki obok kart, folderów i obszarów. Dostęp jest opcjonalny; zakładki nigdy nie są zmieniane.
Its folders and tabs move one level up. Open tabs and saved links are kept.|Її теки й вкладки перейдуть на рівень вище. Відкриті вкладки та збережені посилання залишаться.|Foldery i karty przejdą poziom wyżej. Otwarte karty i zapisane linki zostaną.
Keep activity for|Зберігати активність|Przechowuj aktywność przez
This workspace asks on every close. Keep each link, or remove it.|Цей простір запитує при кожному закритті. Збережіть кожне посилання або видаліть його.|Ten obszar pyta przy każdym zamknięciu. Zachowaj każdy link lub go usuń.
Keep these privacy settings|Зберегти ці налаштування приватності|Zachowaj te ustawienia prywatności
Keep your tree organized, one item at a time.|Упорядковуйте дерево, елемент за елементом.|Porządkuj drzewo, element po elemencie.
Kept when this tab or Chrome group closes.|Зберігається після закриття вкладки чи групи Chrome.|Zostaje po zamknięciu karty lub grupy Chrome.
Link|Посилання|Link
Links|Посилання|Linki
Live|Відкрита|Otwarta
Load models|Завантажити моделі|Wczytaj modele
Loading day history…|Завантаження історії днів…|Wczytywanie historii dni…
Loading tracker…|Завантаження обліку…|Wczytywanie rejestru…
Loading…|Завантаження…|Wczytywanie…
Local|Локально|Lokalnie
Local history and saved copies.|Локальна історія та збережені копії.|Lokalna historia i zapisane kopie.
Locate active|Знайти активну|Znajdź aktywną
If several rules match, the longest pattern wins. Saved addresses and tabs you moved by hand stay put.|Якщо підходить кілька правил, діє найдовший шаблон. Збережені адреси та вкладки, переміщені вручну, лишаються на місці.|Gdy pasuje kilka reguł, działa najdłuższy wzorzec. Zapisane adresy i karty przeniesione ręcznie zostają na miejscu.
Make Side Buddy Manager feel like yours.|Налаштуйте Side Buddy Manager під себе.|Dostosuj Side Buddy Manager do siebie.
Manage statuses|Керувати статусами|Zarządzaj statusami
Mapped Chrome group|Пов’язана група Chrome|Powiązana grupa Chrome
Matching bookmarks|Знайдені закладки|Pasujące zakładki
Model|Модель|Model
Move|Перемістити|Przenieś
Move down|Нижче|W dół
Move selected item to|Перемістити вибраний елемент до|Przenieś wybrany element do
Move selected items to|Перемістити вибрані елементи до|Przenieś wybrane elementy do
Move to|Перемістити в|Przenieś do
Move up|Вище|W górę
Name|Назва|Nazwa
New|Нова|Nowy
New status|Новий статус|Nowy status
New tab|Нова вкладка|Nowa karta
New tabs and changed URLs, across windows. Saved addresses and tabs you moved by hand stay put.|Нові вкладки й змінені адреси в усіх вікнах. Збережені адреси та вкладки, переміщені вручну, лишаються на місці.|Nowe karty i zmienione adresy we wszystkich oknach. Zapisane adresy i karty przeniesione ręcznie zostają na miejscu.
New workspace|Новий простір|Nowy obszar
New {0}|Створення: {0}|Utwórz: {0}
Next activity day|Наступний день активності|Następny dzień aktywności
No matching bookmarks.|Закладок не знайдено.|Nie znaleziono zakładek.
No matching items. Try another term or Ask AI.|Нічого не знайдено. Змініть запит або запитайте ШІ.|Brak wyników. Zmień zapytanie lub zapytaj AI.
No matching tabs.|Відповідних вкладок немає.|Brak pasujących kart.
No recorded activity for this day.|За цей день активності немає.|Brak zapisanej aktywności z tego dnia.
No status|Без статусу|Bez statusu
No statuses yet. Add your first one above.|Статусів ще немає. Додайте перший вище.|Brak statusów. Dodaj pierwszy powyżej.
Nothing removed.|Нічого не видалено.|Nic nie usunięto.
On close|При закритті|Przy zamknięciu
Only on request: send this day’s addresses at your chosen privacy level, titles, durations, project/folder labels and time rules to your configured Gemini model. Excluded domains are omitted. No page content is read.|Лише за запитом: надсилаються адреси цього дня відповідно до приватності, назви, тривалість, назви проєктів/тек і правила часу до вибраної моделі Gemini. Виключені домени пропускаються. Вміст сторінок не зчитується.|Tylko na żądanie: adresy dnia zgodnie z ustawieniami prywatności, tytuły, czas, nazwy projektów/folderów i reguły czasu trafiają do wybranego modelu Gemini. Wykluczone domeny są pomijane. Treść stron nie jest odczytywana.
Open|Відкрити|Otwórz
Open a new Chrome tab in this workspace|Відкрити нову вкладку Chrome в цьому просторі|Otwórz nową kartę Chrome w tym obszarze
Open all|Відкрити все|Otwórz wszystko
Open all {0} saved tabs|Відкрити збережені вкладки: {0}|Otwórz zapisane karty: {0}
Open quick search with|Відкрити швидкий пошук:|Otwórz szybkie wyszukiwanie:
Optional semantic search with Gemini.|Необов’язковий семантичний пошук Gemini.|Opcjonalne wyszukiwanie semantyczne z Gemini.
Options|Параметри|Opcje
Organization can be undone from Snapshots & recovery.|Зміни дерева можна скасувати в «Знімках і відновленні».|Zmiany drzewa można cofnąć w „Migawkach i odzyskiwaniu”.
Organize open tabs and saved links in your workspaces.|Упорядкуйте відкриті вкладки та збережені посилання у своїх просторах.|Uporządkuj otwarte karty i zapisane linki w swoich obszarach roboczych.
Other matches:|Інші збіги:|Inne dopasowania:
PINNED|ЗАКРІПЛЕНІ|PRZYPIĘTE
Panel views|Розділи панелі|Widoki panelu
Pause activity tracking|Призупинити облік активності|Wstrzymaj rejestrowanie aktywności
Pause when idle after|Пауза при бездіяльності через|Pauza po bezczynności przez
Pending closure|Очікує рішення|Czeka na decyzję
Closed tabs to review|Закриті вкладки на розгляд|Zamknięte karty do decyzji
Pin|Закріпити|Przypnij
Pinned grid|Сітка закріплених|Siatka przypiętych
Pinned grid columns|Стовпці сітки закріплених|Kolumny siatki przypiętych
Pinned grid rows|Рядки сітки закріплених|Wiersze siatki przypiętych
Pinned tabs|Закріплені вкладки|Przypięte karty
Pinned tile size|Розмір закріпленої плитки|Rozmiar przypiętego kafelka
Previous activity day|Попередній день активності|Poprzedni dzień aktywności
Project|Проєкт|Projekt
Notes|Нотатки|Notatki
Protected — unchanged|Захищена — без змін|Chroniona — bez zmian
Ranked local search and optional AI across tabs, folders and bookmarks.|Локальний пошук із ранжуванням і необов’язковий ШІ для вкладок, тек і закладок.|Lokalne wyszukiwanie z rankingiem i opcjonalne AI dla kart, folderów i zakładek.
Recently removed · 30 days|Нещодавно видалені · 30 днів|Ostatnio usunięte · 30 dni
Recorded address detail|Деталізація записаних адрес|Szczegółowość zapisywanych adresów
Redo|Повторити|Ponów
Re-read the tab list from Chrome|Звірити список вкладок із Chrome|Wczytaj ponownie listę kart z Chrome
The tab list matches Chrome|Список вкладок збігається з Chrome|Lista kart zgadza się z Chrome
Refresh preview|Оновити перегляд|Odśwież podgląd
Refresh tabs|Оновити вкладки|Odśwież karty
Regenerate day summary|Повторити підсумок дня|Wygeneruj podsumowanie ponownie
Remove|Видалити|Usuń
Remove saved address|Видалити збережену адресу|Usuń zapisany adres
Rename|Перейменувати|Zmień nazwę
Rename status|Перейменувати статус|Zmień nazwę statusu
Reset icon|Скинути піктограму|Resetuj ikonę
Restore|Відновити|Przywróć
Restore copy|Відновити копію|Przywróć kopię
Restore creates a saved copy. Current folders stay intact.|Відновлення створює збережену копію. Поточні теки не змінюються.|Przywracanie tworzy zapisaną kopię. Obecne foldery pozostają nienaruszone.
Restore folder|Відновити теку|Przywróć folder
Resume activity tracking|Відновити облік активності|Wznów rejestrowanie aktywności
Return to saved address {0}|Повернутися до збереженої адреси: {0}|Wróć do zapisanego adresu: {0}
Review exactly what will be sent to Google Gemini. This preview expires after 5 minutes. Excluded domains and address privacy are already applied.|Перегляньте точні дані для Google Gemini. Перегляд дійсний 5 хвилин. Виключення доменів і приватність адрес уже враховано.|Sprawdź dokładne dane dla Google Gemini. Podgląd wygasa po 5 minutach. Wykluczenia domen i prywatność adresów są już uwzględnione.
Routing changed. Preview again before applying.|Сортування змінилося. Оновіть перегляд перед застосуванням.|Reguły lub karty się zmieniły. Odśwież podgląd przed zastosowaniem.
Routing pattern|Шаблон автосортування|Wzorzec przenoszenia
Routing preview|Перегляд автосортування|Podgląd przenoszenia
Rows|Рядки|Wiersze
Rule match type|Тип збігу правила|Typ dopasowania reguły
Rules label your time reports, including past days. They do not move tabs. The first enabled match wins; domain matches include subdomains.|Правила позначають звіти часу, зокрема за минулі дні. Вкладки не переміщуються. Перемагає перше ввімкнене правило; домени включають піддомени.|Reguły opisują raporty czasu, także z poprzednich dni. Nie przenoszą kart. Wygrywa pierwsze włączone dopasowanie; domeny obejmują subdomeny.
Running panel version|Версія відкритої панелі|Wersja otwartego panelu
Save|Зберегти|Zapisz
Save & close|Зберегти й закрити|Zapisz i zamknij
Save & close all|Зберегти й закрити все|Zapisz i zamknij wszystko
Save & close all {0} open tabs · keep folder|Зберегти й закрити вкладки: {0} · тека залишиться|Zapisz i zamknij otwarte karty: {0} · folder zostaje
Save & close · keep in extension|Зберегти й закрити · лишити в розширенні|Zapisz i zamknij · zachowaj w rozszerzeniu
Hold to save & close|Утримуйте, щоб зберегти й закрити|Przytrzymaj, aby zapisać i zamknąć
Press and hold an open tile for a second to save & close its tab.|Натисніть і утримуйте відкриту плитку секунду, щоб зберегти й закрити її вкладку.|Naciśnij i przytrzymaj otwarty kafelek przez sekundę, aby zapisać i zamknąć jego kartę.
Save AI settings|Зберегти налаштування ШІ|Zapisz ustawienia AI
Save a snapshot from a folder or workspace menu.|Збережіть знімок із меню теки чи простору.|Zapisz migawkę z menu folderu lub obszaru.
Save domain exclusions|Зберегти виключення доменів|Zapisz wykluczenia domen
Save address|Зберегти адресу|Zapisz adres
Save addresses|Зберегти адреси|Zapisz adresy
Save status|Зберегти статус|Zapisz status
Saved|Збережена|Zapisana
Saved activity days|Збережені дні активності|Zapisane dni aktywności
Saved address|Збережена адреса|Zapisany adres
Saved locally|Збережено локально|Zapisano lokalnie
Saved pinned tab|Збережена закріплена вкладка|Zapisana przypięta karta
Saving…|Збереження…|Zapisywanie…
Search Chrome bookmarks|Пошук у закладках Chrome|Szukaj w zakładkach Chrome
Search everything · Alt+Shift+K|Пошук усюди · Alt+Shift+K|Szukaj wszędzie · Alt+Shift+K
Search everything|Пошук усюди|Szukaj wszędzie
Search settings|Налаштування пошуку|Ustawienia wyszukiwania
Searching…|Пошук…|Wyszukiwanie…
Select|Вибрати|Wybierz
Select pinned {0}|Вибрати закріплену: {0}|Wybierz przypiętą: {0}
Select all in the list|Вибрати все у списку|Wybierz wszystko na liście
Select {0}|Вибрати {0}|Wybierz {0}
Selected item|Вибраний елемент|Wybrany element
Send recap to Gemini|Надіслати підсумок Gemini|Wyślij podsumowanie do Gemini
Send tab {0}|Надіслати вкладку {0}|Wyślij kartę {0}
Settings|Налаштування|Ustawienia
Settings close policy|Дія при закритті в налаштуваннях|Zachowanie przy zamknięciu w ustawieniach
Settings sections|Розділи налаштувань|Sekcje ustawień
Settings workspace|Простір у налаштуваннях|Obszar w ustawieniach
Shared across all folders and workspaces. Use ↑ / ↓ to set the order shown in folder selectors. Choose a status in a folder’s menu. Colors match Chrome’s group palette; enable Color follows status to also color its folder icon and mapped Chrome groups.|Спільні для всіх тек і просторів. Стрілки ↑ / ↓ змінюють порядок у списках. Статус вибирається в меню теки. Кольори відповідають палітрі Chrome; «Колір за статусом» також змінює піктограму теки й пов’язані групи.|Wspólne dla wszystkich folderów i obszarów. Strzałki ↑ / ↓ zmieniają kolejność na listach. Status wybierasz w menu folderu. Kolory odpowiadają palecie Chrome; „Kolor według statusu” zmienia też ikonę folderu i powiązane grupy.
Shortening retention deletes older activity and summaries immediately. Address detail and exclusions apply to future recording and all new AI recaps; existing history is unchanged.|Скорочення строку зберігання одразу видаляє старі записи й підсумки. Деталізація адрес і виключення діють для нових записів та ШІ-підсумків; наявна історія не змінюється.|Skrócenie okresu od razu usuwa starszą aktywność i podsumowania. Szczegółowość adresów i wykluczenia dotyczą nowych zapisów i podsumowań AI; istniejąca historia pozostaje bez zmian.
Show full URL|Показати повну адресу|Pokaż pełny adres
Show more activity|Показати більше активності|Pokaż więcej aktywności
Showing the first 100 matches.|Показано перші 100 збігів.|Pokazano pierwsze 100 dopasowań.
Snapshot|Знімок|Migawka
Snapshots|Знімки|Migawki
Snapshots & recovery|Знімки й відновлення|Migawki i odzyskiwanie
Snapshots and recovery|Знімки та відновлення|Migawki i odzyskiwanie
Sort A–Z|Сортувати А–Я|Sortuj A–Z
Status|Статус|Status
Status color|Колір статусу|Kolor statusu
Status management|Керування статусами|Zarządzanie statusami
Status name|Назва статусу|Nazwa statusu
Subdomains are excluded too. Domain-only mode also replaces page titles with the domain. Workspace and folder labels are still recorded.|Піддомени також виключені. У режимі «Лише домен» назви сторінок замінюються доменом. Назви просторів і тек усе ще записуються.|Subdomeny też są wykluczone. Tryb „Tylko domena” zastępuje tytuły stron domeną. Nazwy obszarów i folderów nadal są zapisywane.
Suggested by AI|Запропоновано ШІ|Propozycja AI
Go to|Перейти|Przejdź do
Results|Результати|Wyniki
Actions|Дії|Akcje
Navigate|Навігація|Nawigacja
Change type|Змінити тип|Zmień typ
Open {0}|Відкрити {0}|Otwórz {0}
Add a task with this link|Додати завдання з цим посиланням|Dodaj zadanie z tym linkiem
Search, or paste a link…|Пошук або вставте посилання…|Szukaj lub wklej link…
This address cannot be opened by the extension.|Розширення не може відкрити цю адресу.|Rozszerzenie nie może otworzyć tego adresu.
Suggestions|Пропозиції|Propozycje
Summarize day with AI|Підсумувати день за допомогою ШІ|Podsumuj dzień z AI
Switch to dark theme|Увімкнути темну тему|Włącz ciemny motyw
Switch to light theme|Увімкнути світлу тему|Włącz jasny motyw
Tab|Вкладка|Karta
Tabs|Вкладки|Karty
Tabs to send to Gemini|Вкладки для надсилання Gemini|Karty do wysłania do Gemini
The key stays in this extension and is left out of JSON exports.|Ключ зберігається лише в розширенні й не потрапляє в експорт JSON.|Klucz zostaje w rozszerzeniu i nie trafia do eksportu JSON.
Theme|Тема|Motyw
Theme {0}|Тема: {0}|Motyw: {0}
Tile columns|Стовпці плитки|Kolumny kafelka
Tile rows|Рядки плитки|Wiersze kafelka
Time grouping rules|Правила групування часу|Reguły grupowania czasu
Time is checkpointed every minute; unobserved sleep/restart gaps are skipped. No history is imported from Chrome. Full addresses may contain sensitive information.|Час зберігається щохвилини; невідомі проміжки сну чи перезапуску пропускаються. Історія Chrome не імпортується. Повні адреси можуть містити чутливі дані.|Czas jest zapisywany co minutę; nieobserwowane przerwy snu lub restartu są pomijane. Historia Chrome nie jest importowana. Pełne adresy mogą zawierać dane wrażliwe.
Time rule group name|Назва групи правила часу|Nazwa grupy reguły czasu
Time rule match type|Тип збігу правила часу|Typ dopasowania reguły czasu
Time rule pattern|Шаблон правила часу|Wzorzec reguły czasu
Timeline|Хронологія|Oś czasu
Today|Сьогодні|Dzisiaj
Toggle archive in {0}|Перемкнути архів у {0}|Przełącz archiwum w {0}
Toggle folder archive|Розгорнути або згорнути архів тек|Rozwiń lub zwiń archiwum folderów
Total active time|Загальний активний час|Łączny aktywny czas
Tracker|Облік|Rejestr
Tracker idle timeout|Час бездіяльності до паузи|Czas bezczynności do pauzy
Tracker preferences|Налаштування обліку|Ustawienia rejestru
Tracking starts with this update. Browse a web page in Chrome to begin.|Облік починається з цього оновлення. Відкрийте вебсторінку в Chrome.|Rejestrowanie zaczyna się od tej aktualizacji. Otwórz stronę w Chrome.
Try again|Спробувати ще раз|Spróbuj ponownie
URL|Адреса|Adres
URL contains|Адреса містить|Adres zawiera
URL text|Текст адреси|Tekst adresu
Undo restores organization. It does not close or reopen Chrome tabs.|Скасування відновлює структуру. Вкладки Chrome не закриваються й не відкриваються.|Cofanie przywraca strukturę. Nie zamyka ani nie otwiera kart Chrome.
Undo tree change|Скасувати зміну дерева|Cofnij zmianę drzewa
Unpin|Відкріпити|Odepnij
Until I delete it|Доки не видалю|Dopóki nie usunę
Update saved address|Оновити збережену адресу|Zaktualizuj zapisany adres
Save the current address as this tab's saved address.|Зберегти поточну адресу як збережену адресу цієї вкладки.|Zapisz bieżący adres jako zapisany adres tej karty.
Upload custom icon|Завантажити власну піктограму|Prześlij własną ikonę
Upload icon|Завантажити піктограму|Prześlij ikonę
View all data to send|Переглянути всі дані для надсилання|Zobacz wszystkie wysyłane dane
Folders on top|Теки зверху|Foldery na górze
In every workspace, folders stay above tabs and keep your order. New and moved-in tabs go below them; a tab stays between folders only when you drag it there.|У кожному робочому просторі теки залишаються над вкладками у вашому порядку. Нові та переміщені вкладки потрапляють під них; вкладка лишається між теками, лише якщо ви перетягнете її туди.|W każdym obszarze roboczym foldery pozostają nad kartami w Twojej kolejności. Nowe i przeniesione karty trafiają pod nie; karta zostaje między folderami tylko wtedy, gdy przeciągniesz ją tam.
Move back to main window|Повернути в головне вікно|Przenieś z powrotem do głównego okna
Move back to main window {0}|Повернути в головне вікно: {0}|Przenieś z powrotem do głównego okna: {0}
Open in another window · click to move back to the main window|Відкрито в іншому вікні · натисніть, щоб повернути в головне вікно|Otwarta w innym oknie · kliknij, aby przenieść z powrotem do głównego okna
When a tab closes|При закритті вкладки|Gdy karta się zamyka
Window|Вікно|Okno
Winning rule:|Правило-переможець:|Zwycięska reguła:
Working…|Виконується…|Przetwarzanie…
Workspace|Простір|Obszar
Workspace folders and tabs|Теки й вкладки простору|Foldery i karty obszaru
Workspace settings|Налаштування простору|Ustawienia obszaru
Workspace · all windows|Простір · усі вікна|Obszar · wszystkie okna
saved|збережених|zapisanych
selected|вибрано|wybrano
used|використано|użyto
· Stored locally|· Зберігається локально|· Przechowywane lokalnie
. Change extension shortcuts in Chrome → Extensions → Keyboard shortcuts.|. Змінюйте комбінації в Chrome → Розширення → Комбінації клавіш.|. Zmień skróty w Chrome → Rozszerzenia → Skróty klawiszowe.
{0}{1} results|{0}{1} результатів|{0}{1} wyników
{0} bookmarks available|Доступно закладок: {0}|Dostępne zakładki: {0}
{0} · {1} used|{0} · використано: {1}|{0} · użyto: {1}
Action completed.|Дію виконано.|Działanie zakończone.
Arrow keys navigate. Enter opens or expands. Space selects. Shift+F10 opens actions.|Стрілки — навігація. Enter — відкрити або розгорнути. Пробіл — вибрати. Shift+F10 — дії.|Strzałki — nawigacja. Enter — otwórz lub rozwiń. Spacja — wybierz. Shift+F10 — działania.
All|Усе|Wszystko
Projects|Проєкти|Projekty
New folder|Нова тека|Nowy folder
New saved link|Нове збережене посилання|Nowy zapisany link
Search all projects|Пошук у всіх проєктах|Szukaj we wszystkich projektach
Ask every time|Щоразу запитувати|Pytaj za każdym razem
Save link|Зберігати посилання|Zapisuj link
Remove entry|Видаляти запис|Usuwaj wpis
30 seconds|30 секунд|30 sekund
1 minute|1 хвилина|1 minuta
2 minutes|2 хвилини|2 minuty
5 minutes|5 хвилин|5 minut
Status color {0}|Колір статусу: {0}|Kolor statusu: {0}
Edit status {0}|Редагувати статус {0}|Edytuj status {0}
Delete status {0}|Видалити статус {0}|Usuń status {0}
grey|сірий|szary
blue|синій|niebieski
red|червоний|czerwony
yellow|жовтий|żółty
green|зелений|zielony
pink|рожевий|różowy
purple|фіолетовий|fioletowy
cyan|блакитний|błękitny
orange|помаранчевий|pomarańczowy
AI settings saved.|Налаштування ШІ збережено.|Ustawienia AI zapisane.
API key removed.|API-ключ видалено.|Klucz API usunięty.
Loaded {0} available models. Choose one above.|Завантажено моделей: {0}. Виберіть модель вище.|Wczytano modele: {0}. Wybierz model powyżej.
Moved {0} tabs · {1} new folders · {2} rules · {3} changed/closed tabs skipped.|Переміщено вкладок: {0} · нових тек: {1} · правил: {2} · пропущено змінених/закритих: {3}.|Przeniesiono kart: {0} · nowych folderów: {1} · reguł: {2} · pominięto zmienionych/zamkniętych: {3}.
Enter your Gemini API key.|Введіть API-ключ Gemini.|Wprowadź klucz API Gemini.
Gemini access was not granted.|Доступ до Gemini не надано.|Nie przyznano dostępu do Gemini.
Add a Gemini API key in AI settings.|Додайте API-ключ Gemini в налаштуваннях ШІ.|Dodaj klucz API Gemini w ustawieniach AI.
Choose a valid Gemini model.|Виберіть коректну модель Gemini.|Wybierz poprawny model Gemini.
Could not reach Gemini or the request timed out. Try again.|Не вдалося з’єднатися з Gemini або час запиту вичерпано. Спробуйте ще раз.|Nie udało się połączyć z Gemini lub upłynął limit czasu. Spróbuj ponownie.
Gemini rejected the API key or model access.|Gemini відхилив ключ або доступ до моделі.|Gemini odrzucił klucz API lub dostęp do modelu.
Gemini quota or rate limit reached. Try again later.|Вичерпано квоту або ліміт запитів Gemini. Спробуйте пізніше.|Osiągnięto limit Gemini. Spróbuj później.
This Gemini model is unavailable. Load models in AI settings.|Ця модель Gemini недоступна. Завантажте моделі в налаштуваннях ШІ.|Ten model Gemini jest niedostępny. Wczytaj modele w ustawieniach AI.
Gemini request failed ({0}). No changes were made.|Запит Gemini завершився помилкою ({0}). Змін не внесено.|Żądanie Gemini nie powiodło się ({0}). Nie wprowadzono zmian.
Gemini did not complete the response. No changes were made; try again.|Gemini не завершив відповідь. Змін не внесено; спробуйте знову.|Gemini nie zakończył odpowiedzi. Nie wprowadzono zmian; spróbuj ponownie.
Gemini returned invalid JSON. No changes were made.|Gemini повернув некоректні дані JSON. Змін не внесено.|Gemini zwrócił niepoprawne dane JSON. Nie wprowadzono zmian.
Enter an API key first.|Спочатку введіть API-ключ.|Najpierw wprowadź klucz API.
Could not load Gemini models ({0}).|Не вдалося завантажити моделі Gemini ({0}).|Nie udało się wczytać modeli Gemini ({0}).
Choose up to 5000 distinct open web tabs.|Виберіть до 5000 різних відкритих вебвкладок.|Wybierz do 5000 różnych otwartych kart internetowych.
Some selected tabs changed or closed. Review the selection and try again.|Деякі вкладки змінилися або закрилися. Перевірте вибір і повторіть.|Niektóre karty zmieniły się lub zamknęły. Sprawdź wybór i spróbuj ponownie.
AI returned an invalid grouping proposal. Nothing was moved.|ШІ повернув некоректну пропозицію групування. Нічого не переміщено.|AI zwrócił niepoprawną propozycję grupowania. Nic nie przeniesiono.
Remove duplicates ({0})|Видалити дублікати ({0})|Usuń duplikaty ({0})
These open tabs and saved links repeat an address that another copy keeps. Removed copies go to Recently removed; open ones are closed. Active, pinned, playing and annotated copies are kept.|Ці відкриті вкладки та збережені посилання повторюють адресу, яку зберігає інша копія. Видалені копії потрапляють до «Нещодавно видалених», відкриті закриваються. Активні, закріплені, зі звуком і з нотатками копії залишаються.|Te otwarte karty i zapisane linki powtarzają adres, który zachowuje inna kopia. Usunięte kopie trafiają do „Ostatnio usuniętych”, otwarte są zamykane. Aktywne, przypięte, odtwarzające i opisane kopie zostają.
Show duplicates|Показати дублікати|Pokaż duplikaty
Include saved links|Включати збережені посилання|Uwzględnij zapisane linki
Include saved links in AI grouping|Включати збережені посилання в групування ШІ|Uwzględnij zapisane linki w grupowaniu AI
{0} · saved link|{0} · збережене посилання|{0} · zapisany link
Remove duplicate {0}|Видалити дублікат {0}|Usuń duplikat {0}
AI did not return any usable groups. Try again.|ШІ не повернув жодної придатної групи. Спробуйте ще раз.|AI nie zwróciło żadnej użytecznej grupy. Spróbuj ponownie.
No web tabs or saved links to organize.|Немає вебвкладок чи збережених посилань для впорядкування.|Brak kart internetowych ani zapisanych linków do uporządkowania.
The open tab list is too large for one AI request. Close some tabs and try again.|Список завеликий для одного ШІ-запиту. Зменште вибір і повторіть.|Lista jest za duża dla jednego żądania AI. Zmniejsz wybór i spróbuj ponownie.
This proposal expired. Generate it again.|Пропозиція застаріла. Створіть її знову.|Propozycja wygasła. Wygeneruj ją ponownie.
Unknown proposal group.|Невідома група пропозиції.|Nieznana grupa propozycji.
Duplicate tab in proposal.|Повторна вкладка у пропозиції.|Powtórzona karta w propozycji.
A destination folder was removed. Generate a new proposal.|Теку призначення видалено. Створіть нову пропозицію.|Folder docelowy został usunięty. Wygeneruj nową propozycję.
A destination workspace was removed.|Простір призначення видалено.|Docelowy obszar został usunięty.
Enable Gemini access in AI settings first.|Спочатку надайте доступ до Gemini в налаштуваннях ШІ.|Najpierw włącz dostęp do Gemini w ustawieniach AI.
This proposal is already being applied.|Ця пропозиція вже застосовується.|Ta propozycja jest już stosowana.
Proposal not found. Generate it again.|Пропозицію не знайдено. Створіть її знову.|Nie znaleziono propozycji. Wygeneruj ją ponownie.
Enable bookmark search first.|Спочатку ввімкніть пошук закладок.|Najpierw włącz wyszukiwanie zakładek.
This bookmark address cannot be opened by the extension.|Розширення не може відкрити цю адресу закладки.|Rozszerzenie nie może otworzyć tego adresu zakładki.
Enter a domain or part of a URL (up to 2048 characters).|Введіть домен або частину адреси (до 2048 символів).|Wprowadź domenę lub fragment adresu (do 2048 znaków).
Enter a valid domain, such as youtube.com.|Введіть коректний домен, наприклад youtube.com.|Wprowadź poprawną domenę, np. youtube.com.
Enter a valid domain.|Введіть коректний домен.|Wprowadź poprawną domenę.
This item no longer exists.|Цей елемент уже видалено.|Ten element już nie istnieje.
This address cannot be saved.|Цю адресу не можна зберегти.|Tego adresu nie można zapisać.
Chrome cannot reopen this address.|Chrome не може відкрити цю адресу.|Chrome nie może ponownie otworzyć tego adresu.
Routing changed since this preview. Preview the rules again before applying.|Після перегляду дані змінилися. Оновіть перегляд правил перед застосуванням.|Dane zmieniły się od podglądu. Odśwież podgląd reguł przed zastosowaniem.
Choose a tab.|Виберіть вкладку.|Wybierz kartę.
Use a status name from 1 to 40 characters.|Назва статусу має містити від 1 до 40 символів.|Nazwa statusu musi mieć od 1 do 40 znaków.
Choose a status color.|Виберіть колір статусу.|Wybierz kolor statusu.
Status no longer exists.|Цей статус уже видалено.|Ten status już nie istnieje.
A status with this name already exists.|Статус із такою назвою вже існує.|Status o tej nazwie już istnieje.
You can create up to 200 statuses.|Можна створити до 200 статусів.|Możesz utworzyć do 200 statusów.
Choose up or down.|Виберіть напрямок: вище чи нижче.|Wybierz kierunek: w górę lub w dół.
Choose a folder or workspace.|Виберіть теку або простір.|Wybierz folder lub obszar.
Open a normal Chrome window first.|Спочатку відкрийте звичайне вікно Chrome.|Najpierw otwórz zwykłe okno Chrome.
Chrome did not return the new tab.|Chrome не повернув нову вкладку.|Chrome nie zwrócił nowej karty.
Enter a name.|Введіть назву.|Wprowadź nazwę.
Use an http, https, file URL, or a blank tab.|Використовуйте адресу http, https, file або порожню вкладку.|Użyj adresu http, https, file lub pustej karty.
Create this status in General settings first.|Спочатку створіть статус у загальних налаштуваннях.|Najpierw utwórz status w ustawieniach ogólnych.
Choose an emoji or small image.|Виберіть емодзі або невелике зображення.|Wybierz emoji lub mały obraz.
Choose an emoji or small PNG/JPEG/WebP image.|Виберіть емодзі або невелике зображення PNG/JPEG/WebP.|Wybierz emoji lub mały obraz PNG/JPEG/WebP.
Choose an image smaller than 5 MB.|Виберіть зображення менше 5 МБ.|Wybierz obraz mniejszy niż 5 MB.
Only folders support native groups.|Лише теки підтримують групи Chrome.|Tylko foldery obsługują grupy Chrome.
Save an address first.|Спочатку збережіть адресу.|Najpierw zapisz adres.
Chrome did not duplicate this tab.|Chrome не продублював вкладку.|Chrome nie zduplikował tej karty.
Choose a folder.|Виберіть теку.|Wybierz folder.
Snapshot not found.|Знімок не знайдено.|Nie znaleziono migawki.
Close the live tab before removing its saved entry.|Закрийте відкриту вкладку перед видаленням збереженого запису.|Zamknij otwartą kartę przed usunięciem zapisanego wpisu.
This closure has already been resolved.|Рішення щодо цієї вкладки вже прийнято.|Ta zamknięta karta została już rozpatrzona.
The Inbox cannot be deleted.|Inbox не можна видалити.|Nie można usunąć Inbox.
No activity for this day after privacy exclusions.|За цей день немає активності з урахуванням виключень.|Brak aktywności z tego dnia po uwzględnieniu wykluczeń.
A summary for this day is already being generated.|Підсумок цього дня вже створюється.|Podsumowanie tego dnia jest już generowane.
Configure Gemini in General settings → AI first.|Спочатку налаштуйте Gemini: Загальні налаштування → ШІ.|Najpierw skonfiguruj Gemini: Ustawienia ogólne → AI.
Activity was deleted or privacy settings changed. The summary was discarded.|Активність видалено або приватність змінено. Підсумок відхилено.|Aktywność usunięto lub zmieniono prywatność. Podsumowanie odrzucono.
This day is outside the retention period. The summary was discarded.|Цей день поза строком зберігання. Підсумок відхилено.|Ten dzień jest poza okresem przechowywania. Podsumowanie odrzucono.
Choose a workspace to export.|Виберіть простір для експорту.|Wybierz obszar do eksportu.
Backup exceeds 20 MB.|Резервна копія перевищує 20 МБ.|Kopia zapasowa przekracza 20 MB.
Duplicate status IDs or names.|Повторні ID або назви статусів.|Powtórzone ID lub nazwy statusów.
Duplicate item IDs.|Повторні ID елементів.|Powtórzone ID elementów.
Duplicate rule IDs.|Повторні ID правил.|Powtórzone ID reguł.
A routing rule must target a folder.|Правило має вказувати на теку.|Reguła musi wskazywać folder.
Invalid parent.|Некоректний батьківський елемент.|Niepoprawny element nadrzędny.
A tab cannot be a parent.|Вкладка не може містити інші елементи.|Karta nie może zawierać innych elementów.
A saved tab needs a URL.|Збережена вкладка повинна мати адресу.|Zapisana karta musi mieć adres.
Only folders can map native groups.|Лише теки можна пов’язувати з групами Chrome.|Tylko foldery można łączyć z grupami Chrome.
Backup contains a cycle.|Резервна копія містить циклічну структуру.|Kopia zapasowa zawiera cykl.
Import would exceed 200 statuses.|Імпорт перевищить ліміт у 200 статусів.|Import przekroczyłby limit 200 statusów.
Background service unavailable.|Фоновий процес недоступний.|Proces w tle jest niedostępny.
Background service unavailable. Reload the extension and try again.|Фоновий процес недоступний. Перезавантажте розширення й повторіть.|Proces w tle jest niedostępny. Przeładuj rozszerzenie i spróbuj ponownie.
Reload Side Buddy Manager in chrome://extensions to update the background service.|Перезавантажте Side Buddy Manager на chrome://extensions для оновлення фонового процесу.|Przeładuj Side Buddy Manager na chrome://extensions, aby zaktualizować proces w tle.
Choose a valid workspace scope for the selected tabs.|Виберіть коректні простори для вибраних вкладок.|Wybierz poprawne obszary dla wybranych kart.
Could not save the status. Try again.|Не вдалося зберегти статус. Повторіть спробу.|Nie udało się zapisać statusu. Spróbuj ponownie.
Could not change the status order.|Не вдалося змінити порядок статусів.|Nie udało się zmienić kolejności statusów.
Bookmark access was not granted.|Доступ до закладок не надано.|Nie przyznano dostępu do zakładek.
This preview expired or activity changed. Review the day again before sending.|Перегляд застарів або активність змінилася. Перегляньте день ще раз перед надсиланням.|Podgląd wygasł lub aktywność się zmieniła. Sprawdź dzień ponownie przed wysłaniem.
Archived ·|Архів ·|Archiwum ·
Save and close|Зберегти й закрити|Zapisz i zamknij
Save and close folder|Зберегти й закрити теку|Zapisz i zamknij folder
Open folder|Відкрити теку|Otwórz folder
Close saved tab|Закрити збережену вкладку|Zamknij zapisaną kartę
Close and remove|Закрити й видалити|Zamknij i usuń
Switch to pinned|Перейти до закріпленої|Przejdź do przypiętej
Open saved pinned|Відкрити збережену закріплену|Otwórz zapisaną przypiętą
Pinned · window {0}|Закріплена · вікно {0}|Przypięta · okno {0}
Saved pinned · click to reopen|Збережена закріплена · натисніть, щоб відкрити|Zapisana przypięta · kliknij, aby otworzyć
Duplicates|Дублікати|Duplikaty
Archived copy|Архівна копія|Zarchiwizowana kopia
Duplicate manager|Менеджер дублікатів|Menedżer duplikatów
Find duplicates|Знайти дублікати|Znajdź duplikaty
Finds open tabs and saved links with exactly the same address, including query parameters and fragments. Nothing changes until you confirm.|Знаходить відкриті вкладки й збережені посилання з повністю однаковою адресою, включно з параметрами й фрагментами. Нічого не змінюється, доки ви не підтвердите.|Znajduje otwarte karty i zapisane linki o dokładnie tym samym adresie, wraz z parametrami i fragmentami. Nic się nie zmienia, dopóki nie potwierdzisz.
{0} copies · {1} stay|Копій: {0} · залишаться: {1}|Kopie: {0} · zostaną: {1}
Remove copy {0}|Видалити копію {0}|Usuń kopię {0}
Will be removed|Буде видалено|Zostanie usunięta
Stays|Залишиться|Zostaje
Open tab|Відкрита вкладка|Otwarta karta
Saved link|Збережене посилання|Zapisany link
Has items inside|Містить вкладені елементи|Zawiera elementy w środku
At least one copy stays|Хоча б одна копія залишається|Co najmniej jedna kopia zostaje
Keep only this one|Залишити лише цю|Zostaw tylko tę
Removed copies are in Recently removed. Scan again before another cleanup.|Видалені копії — у нещодавно видалених. Перед наступним очищенням повторіть пошук.|Usunięte kopie są w ostatnio usuniętych. Przed kolejnym czyszczeniem przeskanuj ponownie.
{0} duplicate groups · {1} copies to remove (maximum 100)|Груп дублікатів: {0} · до видалення: {1} (максимум 100)|Grupy duplikatów: {0} · do usunięcia: {1} (maksymalnie 100)
The best copy of each address stays: pinned first, then one in a folder, then one in a workspace other than Inbox. The others are ticked for removal; click a copy to change that. Copies with notes, a custom name, icon or favorite are never ticked for you, and active, audible or essential tabs cannot be removed here.|Найкраща копія кожної адреси залишається: спершу закріплена, потім та, що в теці, потім та, що в просторі, а не у Вхідних. Решту позначено до видалення; клацніть копію, щоб це змінити. Копії з нотатками, власною назвою, піктограмою чи в обраному ніколи не позначаються автоматично, а активні, озвучувані чи важливі вкладки тут видалити не можна.|Najlepsza kopia każdego adresu zostaje: najpierw przypięta, potem ta w folderze, potem ta w obszarze innym niż Skrzynka. Pozostałe są zaznaczone do usunięcia; kliknij kopię, aby to zmienić. Kopie z notatkami, własną nazwą, ikoną lub w ulubionych nigdy nie są zaznaczane automatycznie, a aktywnych, odtwarzających dźwięk lub niezbędnych kart nie można tu usunąć.
Best copy|Найкраща копія|Najlepsza kopia
Tick plain extra copies|Позначити зайві копії|Zaznacz zbędne kopie
Untick all|Зняти всі позначки|Odznacz wszystko
Remove {0} copies…|Видалити копії ({0})…|Usuń kopie ({0})…
Remove {0} copies?|Видалити копії ({0})?|Usunąć kopie ({0})?
{0} open tabs close. Every removed copy goes to Recently removed with its notes and settings: up to 100 entries for 30 days. Forms and page history of closed tabs cannot be restored.|Відкриті вкладки закриються ({0}). Кожна видалена копія з нотатками й налаштуваннями потрапить у нещодавно видалені: до 100 записів на 30 днів. Форми й історію сторінки закритих вкладок відновити не можна.|Otwarte karty zostaną zamknięte ({0}). Każda usunięta kopia z notatkami i ustawieniami trafi do ostatnio usuniętych: do 100 wpisów przez 30 dni. Formularzy i historii stron zamkniętych kart nie da się przywrócić.
Every removed copy goes to Recently removed with its notes and settings: up to 100 entries for 30 days.|Кожна видалена копія з нотатками й налаштуваннями потрапить у нещодавно видалені: до 100 записів на 30 днів.|Każda usunięta kopia z notatkami i ustawieniami trafi do ostatnio usuniętych: do 100 wpisów przez 30 dni.
Duplicate scope|Область пошуку дублікатів|Zakres wyszukiwania duplikatów
All workspaces|Усі простори|Wszystkie obszary
Duplicate type|Тип дублікатів|Typ duplikatów
Scan duplicates|Шукати дублікати|Skanuj duplikaty
Duplicate address {0}|Повторна адреса {0}|Powtórzony adres {0}
{0} copies|Копій: {0}|Kopie: {0}
Active tab|Активна вкладка|Aktywna karta
Pinned|Закріплена|Przypięta
Playing audio|Відтворює звук|Odtwarza dźwięk
Essential|Важлива|Niezbędna
Saved metadata|Збережені метадані|Zapisane metadane
Previous copies|Попередні копії|Poprzednie kopie
Next copies|Наступні копії|Następne kopie
Previous groups|Попередні групи|Poprzednie grupy
Next groups|Наступні групи|Następne grupy
Closed: {0} · removed: {1} · changed/skipped: {2} · unfinished: {3}|Закрито: {0} · видалено: {1} · змінено/пропущено: {2} · не завершено: {3}|Zamknięto: {0} · usunięto: {1} · zmieniono/pominięto: {2} · niedokończone: {3}
Clear selection|Скасувати вибір|Wyczyść wybór
No duplicate addresses in this scope.|У цій області однакових адрес немає.|Brak powtórzonych adresów w tym zakresie.
Confirm duplicate cleanup|Підтвердження очищення дублікатів|Potwierdzenie czyszczenia duplikatów
Confirm removal|Підтвердити видалення|Potwierdź usunięcie
Back to selection|Назад до вибору|Wróć do wyboru
Cleanup could not finish. Scan again and review the remaining copies.|Очищення не завершено. Повторіть пошук і перевірте решту копій.|Nie udało się zakończyć czyszczenia. Przeskanuj ponownie i sprawdź pozostałe kopie.
Choose a workspace for duplicate review.|Виберіть простір для перегляду дублікатів.|Wybierz obszar do sprawdzenia duplikatów.
Select between 1 and 100 distinct duplicate copies.|Виберіть від 1 до 100 різних копій дублікатів.|Wybierz od 1 do 100 różnych kopii duplikatów.
Duplicates changed since this review. Scan again before applying.|Після перегляду дублікати змінилися. Повторіть пошук перед застосуванням.|Duplikaty zmieniły się od podglądu. Przeskanuj ponownie przed zastosowaniem.
Keep at least one copy of every address.|Залиште хоча б одну копію кожної адреси.|Zachowaj co najmniej jedną kopię każdego adresu.
Protected copies cannot be cleaned up here.|Захищені копії не можна очистити в цьому інструменті.|Chronionych kopii nie można usunąć w tym narzędziu.
Select only copies listed in this duplicate review.|Вибирайте лише копії з цього перегляду дублікатів.|Wybieraj tylko kopie z tego podglądu duplikatów.
Full backup|Повна резервна копія|Pełna kopia zapasowa
Preparing full backup…|Підготовка повної копії…|Przygotowywanie pełnej kopii…
Backup part {0} of {1}|Частина копії {0} з {1}|Część kopii {0} z {1}
Full backup downloaded. Keep this file private.|Повну копію завантажено. Зберігайте цей файл приватно.|Pełna kopia pobrana. Przechowuj ten plik prywatnie.
Checking full backup…|Перевірка повної копії…|Sprawdzanie pełnej kopii…
Restoring full backup…|Відновлення повної копії…|Przywracanie pełnej kopii…
Full backup restored. Reload the panel to continue.|Повну копію відновлено. Перезавантажте панель, щоб продовжити.|Pełna kopia przywrócona. Załaduj panel ponownie, aby kontynuować.
All workspaces, tabs, folders, notes, icons, rules, snapshots, trash, undo history, tracker history, AI recaps and settings in one file.|Усі простори, вкладки, теки, нотатки, іконки, правила, знімки, кошик, історія скасувань, історія обліку, ШІ-підсумки й налаштування в одному файлі.|Wszystkie obszary, karty, foldery, notatki, ikony, reguły, migawki, kosz, historia cofania, historia rejestru, podsumowania AI i ustawienia w jednym pliku.
Include Gemini API key|Додати до файлу API-ключ Gemini|Dołącz klucz API Gemini
The file is not encrypted. It may contain private URLs, notes and your API key. Keep it private.|Файл не зашифровано. Він може містити приватні адреси, нотатки та ваш API-ключ. Зберігайте його приватно.|Plik nie jest zaszyfrowany. Może zawierać prywatne adresy, notatki i klucz API. Przechowuj go prywatnie.
Export everything|Експортувати все|Eksportuj wszystko
Restore full backup|Відновити повну копію|Przywróć pełną kopię
Full backup file|Файл повної резервної копії|Plik pełnej kopii zapasowej
Backup from {0} · v{1}|Копія від {0} · v{1}|Kopia z {0} · v{1}
{0} workspaces · {1} folders · {2} tabs · {3} rules|Просторів: {0} · тек: {1} · вкладок: {2} · правил: {3}|Obszary: {0} · foldery: {1} · karty: {2} · reguły: {3}
{0} snapshots · {1} trash items · {2} undo/redo entries|Знімків: {0} · у кошику: {1} · скасувань/повторів: {2}|Migawki: {0} · kosz: {1} · cofnięcia/ponowienia: {2}
{0} tracker intervals · {1} AI recaps|Інтервалів обліку: {0} · ШІ-підсумків: {1}|Przedziały rejestru: {0} · podsumowania AI: {1}
API key included|API-ключ включено|Klucz API dołączony
No API key in this file|У цьому файлі немає API-ключа|Ten plik nie zawiera klucza API
Restoring replaces extension data and settings. Current Chrome tabs stay open. Previously open tabs are restored as saved links.|Відновлення замінить дані й налаштування розширення. Поточні вкладки Chrome залишаться відкритими. Раніше відкриті вкладки відновляться як збережені посилання.|Przywracanie zastąpi dane i ustawienia rozszerzenia. Obecne karty Chrome pozostaną otwarte. Wcześniej otwarte karty zostaną zapisane jako linki.
I reviewed this backup and want to replace my extension data.|Я перевірив цю копію та хочу замінити дані розширення.|Sprawdziłem tę kopię i chcę zastąpić dane rozszerzenia.
Confirm full restore|Підтвердити повне відновлення|Potwierdź pełne przywracanie
Reload panel|Перезавантажити панель|Załaduj panel ponownie
Chrome cookies, passwords, page contents and native bookmarks are outside this backup. Chrome permissions must be granted again on a new browser.|Копія не містить cookies, паролів, вмісту сторінок і власних закладок Chrome. У новому браузері дозволи Chrome потрібно надати повторно.|Kopia nie obejmuje plików cookie, haseł, treści stron ani zakładek Chrome. W nowej przeglądarce trzeba ponownie przyznać uprawnienia Chrome.
Workspace exports below contain only the library. Importing them merges saved links and disables imported routing rules.|Експорти просторів нижче містять лише бібліотеку. Їхній імпорт додає збережені посилання та вимикає імпортовані правила.|Poniższe eksporty obszarów zawierają tylko bibliotekę. Import dodaje zapisane linki i wyłącza importowane reguły.
Full backup exceeds 256 MB.|Повна копія перевищує 256 МБ.|Pełna kopia przekracza 256 MB.
{0} live|Відкрито: {0}|Otwarte: {0}
{0} saved|збережено: {0}|zapisane: {0}
{0} selected|{0} вибрано|{0} wybrano
Panel header|Заголовок панелі|Nagłówek panelu
Tracking|Відстеження|Śledzenie
Paused|Призупинено|Wstrzymano
Idle or locked|Бездіяльність або блокування|Bezczynność lub blokada
Chrome is not focused|Chrome не у фокусі|Chrome nie jest aktywny
No active web page|Немає активної вебсторінки|Brak aktywnej strony internetowej
Excluded domain|Виключений домен|Wykluczona domena
Waiting for a Chrome window|Очікування вікна Chrome|Oczekiwanie na okno Chrome
Starting|Запуск|Uruchamianie
Restored|Відновлено|Przywrócono
Enable time rule {0}|Увімкнути правило часу {0}|Włącz regułę czasu {0}
Move time rule up {0}|Перемістити правило часу {0} вище|Przenieś regułę czasu {0} w górę
Delete time rule {0}|Видалити правило часу {0}|Usuń regułę czasu {0}
Delete all activity and the AI summary for {0}? Tracking continues if enabled.|Видалити всю активність і ШІ-підсумок за {0}? Облік триватиме, якщо його ввімкнено.|Usunąć całą aktywność i podsumowanie AI za {0}? Włączone rejestrowanie będzie kontynuowane.
{0} links · {1} visits|посилань: {0} · відвідувань: {1}|linki: {0} · wizyty: {1}
{0} visits|відвідувань: {0}|wizyty: {0}
{0} visits · {1}|відвідувань: {0} · {1}|wizyty: {0} · {1}
{0} links · {1} omitted · {2}|посилань: {0} · пропущено: {1} · {2}|linki: {0} · pominięto: {1} · {2}
{0} moves · {1} conflicts|{0} переміщень · {1} конфліктів|{0} przeniesień · {1} konfliktów
Delete “{0}”? It will be cleared from {1} current items and saved snapshots. Folders and tabs stay.|Видалити «{0}»? Його буде видалено з {1} поточних елементів і збережених знімків. Теки й вкладки залишаться.|Usunąć „{0}”? Zostanie usunięty z {1} bieżących elementów i zapisanych migawek. Foldery i karty zostają.
Move status {0} up|Перемістити статус {0} вище|Przenieś status {0} w górę
Move status {0} down|Перемістити статус {0} нижче|Przenieś status {0} w dół
Window {0}|Вікно {0}|Okno {0}
Review titles and URLs before sending ({0})|Переглянути назви й адреси перед надсиланням ({0})|Sprawdź tytuły i adresy przed wysłaniem ({0})
{0} selected tabs and saved links. Gemini reads their titles, URLs and folder metadata in the selected workspaces. Saved links move without opening. Nothing moves until you apply the selection. Page contents are not read.|Вибрано вкладок і збережених посилань: {0}. Gemini читає їхні назви, адреси й метадані тек у вибраних просторах. Збережені посилання переміщуються без відкриття. Нічого не переміщується, доки ви не застосуєте вибір. Вміст сторінок не зчитується.|Wybrane karty i zapisane linki: {0}. Gemini odczytuje ich tytuły, adresy URL i metadane folderów w wybranych obszarach. Zapisane linki są przenoszone bez otwierania. Nic nie zostanie przeniesione, dopóki nie zastosujesz wyboru. Treść stron nie jest odczytywana.
{0} analyzed · {1} proposed groups · {2} left unchanged. Closed, navigated or manually moved tabs are skipped when applying.|{0} проаналізовано · {1} запропонованих груп · {2} без змін. Закриті, переміщені вручну вкладки та вкладки зі зміненою адресою пропускаються.|{0} przeanalizowano · {1} proponowanych grup · {2} bez zmian. Zamknięte, ręcznie przeniesione karty i karty ze zmienionym adresem są pomijane.
{0} analyzed · {1} proposed groups. Closed, navigated or manually moved tabs are skipped when applying.|{0} проаналізовано · {1} запропонованих груп. Закриті, переміщені вручну вкладки та вкладки зі зміненою адресою пропускаються.|{0} przeanalizowano · {1} proponowanych grup. Zamknięte, ręcznie przeniesione karty i karty ze zmienionym adresem są pomijane.
{0} / {1} tabs|{0} / {1} вкладок|{0} / {1} kart
{0} · saved address|{0} · збережена адреса|{0} · zapisany adres
Rules: {0}|Правила: {0}|Reguły: {0}
Reopen the extension to recover the previous data.|Відкрийте розширення знову, щоб відновити попередні дані.|Otwórz rozszerzenie ponownie, aby odzyskać poprzednie dane.
Time rule IDs must be unique.|Ідентифікатори правил часу мають бути унікальними.|Identyfikatory reguł czasu muszą być unikatowe.
Unknown tracker command.|Невідома команда обліку.|Nieznane polecenie rejestru.
Unsupported command. Reload the extension to update its background service.|Непідтримувана команда. Перезавантажте розширення, щоб оновити фонову службу.|Nieobsługiwane polecenie. Przeładuj rozszerzenie, aby zaktualizować usługę w tle.
Choose a destination for the bulk move.|Виберіть місце призначення для групового переміщення.|Wybierz miejsce docelowe dla zbiorczego przeniesienia.
Select only folders.|Виберіть лише теки.|Wybierz tylko foldery.
Unsupported feature command.|Непідтримувана команда функції.|Nieobsługiwane polecenie funkcji.
Full backup is missing Inbox.|У повній резервній копії відсутні Вхідні.|W pełnej kopii zapasowej brakuje Skrzynki.
Invalid snapshot live references.|Недійсні посилання знімка на відкриті вкладки.|Nieprawidłowe odwołania migawki do otwartych kart.
Invalid open tab references.|Недійсні посилання на відкриті вкладки.|Nieprawidłowe odwołania do otwartych kart.
Backup key flag does not match its contents.|Позначка ключа резервної копії не відповідає її вмісту.|Flaga klucza kopii zapasowej nie odpowiada jej zawartości.
Restored library and current open tabs would exceed 50000 items.|Відновлена бібліотека разом із відкритими вкладками перевищить 50000 елементів.|Przywrócona biblioteka wraz z otwartymi kartami przekroczyłaby 50000 elementów.
Backup transfer expired. Select the file again.|Передавання резервної копії прострочено. Виберіть файл знову.|Transfer kopii zapasowej wygasł. Wybierz plik ponownie.
Backup transfer is incomplete.|Передавання резервної копії не завершено.|Transfer kopii zapasowej jest niekompletny.
Too many backup transfers. Finish or cancel the previous transfer.|Забагато передавань резервних копій. Завершіть або скасуйте попереднє.|Za dużo transferów kopii zapasowych. Zakończ lub anuluj poprzedni transfer.
Invalid backup part.|Недійсна частина резервної копії.|Nieprawidłowa część kopii zapasowej.
Invalid backup transfer size.|Недійсний розмір передавання резервної копії.|Nieprawidłowy rozmiar transferu kopii zapasowej.
Invalid backup part order.|Недійсний порядок частин резервної копії.|Nieprawidłowa kolejność części kopii zapasowej.
Review this full backup before restoring it.|Перегляньте цю повну резервну копію перед відновленням.|Sprawdź tę pełną kopię zapasową przed przywróceniem.
Unknown full backup command.|Невідома команда повної резервної копії.|Nieznane polecenie pełnej kopii zapasowej.
Cyclic tree.|Циклічне дерево.|Cykliczne drzewo.
Workspaces stay at the root; tabs cannot contain items.|Простори залишаються в корені; вкладки не можуть містити елементи.|Obszary pozostają w katalogu głównym; karty nie mogą zawierać elementów.
A folder cannot be moved into itself or its descendants.|Теку не можна перемістити в себе або у вкладені теки.|Folderu nie można przenieść do niego samego ani do jego podfolderów.
Invalid drop target.|Недійсне місце перетягування.|Nieprawidłowe miejsce upuszczenia.
Choose two pinned tabs.|Виберіть дві закріплені вкладки.|Wybierz dwie przypięte karty.
Reorder pins within the same workspace.|Змінюйте порядок закріплених вкладок у межах одного простору.|Zmieniaj kolejność przypiętych kart w obrębie jednego obszaru.
Choose a workspace.|Виберіть простір.|Wybierz obszar.
Use 2–12 columns and 1–24 rows.|Використовуйте 2–12 стовпців і 1–24 рядки.|Użyj 2–12 kolumn i 1–24 wierszy.
Choose a pinned tab.|Виберіть закріплену вкладку.|Wybierz przypiętą kartę.
Choose a tile size and position inside the grid.|Виберіть розмір і положення плитки в межах сітки.|Wybierz rozmiar i położenie kafelka w obrębie siatki.
Tree contains a cycle or missing parent.|Дерево містить цикл або відсутню батьківську теку.|Drzewo zawiera cykl lub brakujący element nadrzędny.
Sleep|Приспати|Uśpij
Sleep all tabs|Приспати всі вкладки|Uśpij wszystkie karty
Sleep all tabs ({0})|Приспати всі вкладки ({0})|Uśpij wszystkie karty ({0})
Sleeping · reloads when opened|Спить · перезавантажиться під час відкриття|Uśpiona · przeładuje się po otwarciu
Sleep · free memory, keep the tab open|Приспати · звільнити пам'ять, вкладка лишається відкритою|Uśpij · zwolnij pamięć, karta pozostaje otwarta
Sleep all open tabs · free memory, keep them open|Приспати всі відкриті вкладки · звільнити пам'ять, вони лишаються відкритими|Uśpij wszystkie otwarte karty · zwolnij pamięć, pozostaną otwarte
Chrome unloads the page to free memory. The tab stays open and reloads when you switch to it.|Chrome вивантажує сторінку, щоб звільнити пам'ять. Вкладка лишається відкритою й перезавантажується, коли ви на неї переходите.|Chrome zwalnia stronę z pamięci. Karta pozostaje otwarta i przeładuje się, gdy do niej przejdziesz.
Chrome cannot put the tab you are viewing to sleep. Switch to another tab first.|Chrome не може приспати вкладку, яку ви зараз переглядаєте. Спершу перейдіть на іншу вкладку.|Chrome nie może uśpić karty, którą teraz oglądasz. Najpierw przejdź do innej karty.
This tab is playing sound, so it stays awake.|Ця вкладка відтворює звук, тому не засинає.|Ta karta odtwarza dźwięk, więc nie zostanie uśpiona.
Tabs Chrome could not put to sleep: {0}. They stay loaded.|Вкладок, які Chrome не зміг приспати: {0}. Вони лишаються завантаженими.|Karty, których Chrome nie uśpił: {0}. Pozostają załadowane.
Bring back {0} tabs from other windows|Повернути вкладки з інших вікон: {0}|Przywróć karty z innych okien: {0}
Open in new window ({0})|Відкрити в новому вікні ({0})|Otwórz w nowym oknie ({0})
Move to new window|Перемістити в нове вікно|Przenieś do nowego okna
Open tabs move into a new window; saved links open there.|Відкриті вкладки переїдуть у нове вікно, а збережені посилання відкриються там.|Otwarte karty przeniosą się do nowego okna, a zapisane linki otworzą się w nim.
This folder has no tabs to open in a window.|У цій теці немає вкладок, які можна відкрити у вікні.|W tym folderze nie ma kart do otwarcia w oknie.
All open tabs are already in the main window.|Усі відкриті вкладки вже в головному вікні.|Wszystkie otwarte karty są już w oknie głównym.
Chrome did not return the new window.|Chrome не повернув нове вікно.|Chrome nie zwrócił nowego okna.
Archive suggestions|Варто заархівувати|Warto zarchiwizować
More tools|Інші інструменти|Więcej narzędzi
Delete the recorded work of this day?|Видалити записаний час цього дня?|Usunąć zapisany czas tego dnia?
Saved tabs|Збережені|Zapisane
Automatic|Автоматично|Automatycznie
Days: {0}|Днів: {0}|Dni: {0}
{0}s|{0} с|{0} s
{0}m|{0} хв|{0} min
{0}h {1}m|{0} год {1} хв|{0} godz. {1} min
No tab in these folders was opened for {0}+ days. Archive them, set a status, or keep them for now.|У цих теках жодну вкладку не відкривали {0}+ днів. Заархівуйте їх, задайте статус або поки залиште.|W tych folderach żadnej karty nie otwierano od {0}+ dni. Zarchiwizuj je, nadaj status albo na razie zostaw.
Show {0} in the tree|Показати {0} у дереві|Pokaż {0} w drzewie
Last used {0} days ago|Востаннє використано {0} дн. тому|Ostatnio używane {0} dni temu
{0} d|{0} дн.|{0} d
Set status for {0}|Задати статус для {0}|Ustaw status dla {0}
Archive folder {0}|Архівувати теку {0}|Archiwizuj folder {0}
Keep {0}|Залишити {0}|Zachowaj {0}
Keep · ask again in {0} days|Залишити · запитати знову через {0} дн.|Zachowaj · zapytaj ponownie za {0} dni
Suggest archiving folders unused for|Пропонувати архівувати теки, не використані протягом|Proponuj archiwizację folderów nieużywanych przez
After {0} days|Днів без відкриття: {0}|Dni bez otwarcia: {0}
Agents|Агенти|Agenci
Agent tab groups|Групи вкладок агентів|Grupy kart agentów
Toggle agent tab groups|Показати або сховати групи вкладок агентів|Pokaż lub ukryj grupy kart agentów
Close agent tabs and clear the list|Закрити вкладки агентів і очистити список|Zamknij karty agentów i wyczyść listę
Return tabs and close {0}|Повернути вкладки й закрити {0}|Przywróć karty i zamknij {0}
Return {0} tabs to where they were and close this agent group|Повернути вкладки ({0}) на їхні місця й закрити цю групу агента|Przywróć karty ({0}) na ich miejsca i zamknij tę grupę agenta
Choose an agent group.|Виберіть групу агента.|Wybierz grupę agenta.
Agent tabs closed.|Вкладки агентів закрито.|Zamknięto karty agentów.
{0} agent tabs were closed. They are in Recently removed.|Закрито вкладок агентів: {0}. Вони в «Нещодавно видалених».|Zamknięto kart agentów: {0}. Są w „Ostatnio usuniętych”.
Move to Agents|Перемістити до агентів|Przenieś do agentów
Move out of Agents|Прибрати з агентів|Zabierz z agentów
List tab groups opened by AI agents in their own Agents section below the tree.|Показувати групи вкладок, відкриті ШІ-агентами, в окремій секції «Агенти» під деревом.|Pokazuj grupy kart otwarte przez agentów AI w osobnej sekcji „Agenci” pod drzewem.
A Chrome tab group counts as an agent group when its name starts with an emoji, like the ✅ and ⌛ groups Claude opens. Right-click a folder to move it into or out of Agents yourself.|Група вкладок Chrome вважається агентською, якщо її назва починається з емодзі, як групи ✅ і ⌛, що їх відкриває Claude. Клацніть теку правою кнопкою, щоб самостійно перемістити її до агентів або прибрати звідти.|Grupa kart Chrome jest uznawana za grupę agenta, gdy jej nazwa zaczyna się od emoji, jak grupy ✅ i ⌛ otwierane przez Claude. Kliknij folder prawym przyciskiem, aby samodzielnie przenieść go do agentów lub z nich zabrać.
Close idle agent groups|Закривати неактивні групи агентів|Zamykaj nieaktywne grupy agentów
Close the tabs of an agent group once nothing changed in it for this long. Tabs the agent took from your folders go back there.|Закривати вкладки групи агента, якщо в ній нічого не змінювалося стільки часу. Вкладки, які агент забрав із ваших тек, повертаються туди.|Zamykaj karty grupy agenta, gdy nic się w niej nie zmieniło przez ten czas. Karty, które agent zabrał z Twoich folderów, wracają na miejsce.
The clock restarts whenever the agent renames the group or opens, closes or navigates a tab in it, and when you look at one of its tabs. Closed tabs go to Recently removed; saved links, tabs playing sound, tabs set to Keep open and the tab you are viewing stay. Off by default.|Відлік починається заново, коли агент перейменовує групу, відкриває, закриває чи переходить у вкладці, а також коли ви переглядаєте одну з її вкладок. Закриті вкладки потрапляють до «Нещодавно видалених»; збережені посилання, вкладки зі звуком, вкладки «Не закривати» і вкладка, яку ви переглядаєте, залишаються. Типово вимкнено.|Odliczanie zaczyna się od nowa, gdy agent zmienia nazwę grupy, otwiera, zamyka lub przechodzi na inną stronę w karcie oraz gdy oglądasz jedną z jej kart. Zamknięte karty trafiają do „Ostatnio usuniętych”; zapisane linki, karty z dźwiękiem, karty „Nie zamykaj” i oglądana karta zostają. Domyślnie wyłączone.
Close agent groups idle for|Закривати групи агентів, неактивні протягом|Zamykaj grupy agentów nieaktywne przez
Off|Вимкнено|Wyłączone
Folders where no tab was opened for this long appear above the tree, to archive, give a status or keep. Folders with open tabs, favorites and archived folders are skipped.|Теки, у яких стільки часу не відкривали жодної вкладки, з'являються над деревом: їх можна заархівувати, задати статус або залишити. Теки з відкритими вкладками, обрані й архівні теки пропускаються.|Foldery, w których przez ten czas nie otwarto żadnej karty, pojawiają się nad drzewem: możesz je zarchiwizować, nadać status lub zostawić. Foldery z otwartymi kartami, ulubione i zarchiwizowane są pomijane.
Not saved|Не збережено|Nie zapisano
More|Більше|Więcej
Name & icon|Назва та піктограма|Nazwa i ikona
New folder inside|Нова тека всередині|Nowy folder w środku
Today {0}|сьогодні {0}|dzisiaj {0}
A saved address survives closing this tab or its Chrome group, and the tab can return to it.|Збережена адреса лишається після закриття вкладки чи її групи Chrome, і вкладка може до неї повернутися.|Zapisany adres pozostaje po zamknięciu karty lub jej grupy Chrome, a karta może do niego wrócić.
Save a copy of this folder to restore later.|Зберегти копію теки, щоб відновити пізніше.|Zapisz kopię folderu, aby przywrócić ją później.
General|Загальне|Ogólne
Tabs & folders|Вкладки й теки|Karty i foldery
Time tracking|Облік часу|Rejestr czasu
Advanced|Додатково|Zaawansowane
Recorded time stays in this browser until you send it somewhere.|Записаний час лишається в цьому браузері, доки ви його нікуди не надішлете.|Zapisany czas zostaje w tej przeglądarce, dopóki go gdzieś nie wyślesz.
Kept open|Не закривається|Nie zamyka się
Keep open|Не закривати|Nie zamykaj
Never sleep|Не присипляти|Nie usypiaj
Kept open {0}|{0} не закривається|{0} nie zamyka się
Kept open · close actions skip this tab. Turn off in its menu.|Не закривається · дії закриття пропускають цю вкладку. Вимкнути можна в її меню.|Nie zamyka się · akcje zamykania pomijają tę kartę. Wyłącz w jej menu.
Kept open. Turn off Keep open to close it.|Не закривається. Щоб закрити, вимкніть «Не закривати».|Nie zamyka się. Aby ją zamknąć, wyłącz „Nie zamykaj”.
This tab is kept open. Turn off Keep open in its menu first.|Ця вкладка не закривається. Спершу вимкніть «Не закривати» в її меню.|Ta karta się nie zamyka. Najpierw wyłącz „Nie zamykaj” w jej menu.
This tab is set to stay awake.|Для цієї вкладки ввімкнено «Не присипляти».|Ta karta ma włączone „Nie usypiaj”.
Remove {0}? Click again|Видалити {0}? Натисніть ще раз|Usunąć {0}? Kliknij ponownie
Open tabs close; tabs and saved links go to Recently removed. Kept-open tabs stay.|Відкриті вкладки закриються; вкладки й збережені посилання потраплять у «Нещодавно видалені». Вкладки з «Не закривати» лишаться.|Otwarte karty zostaną zamknięte; karty i zapisane linki trafią do „Ostatnio usuniętych”. Karty z „Nie zamykaj” zostaną.
Select only tabs.|Виберіть лише вкладки.|Wybierz tylko karty.
Select several|Вибрати кілька|Zaznacz kilka
Remove tabs ({0})|Видалити вкладки ({0})|Usuń karty ({0})
Delete folders ({0})|Видалити теки ({0})|Usuń foldery ({0})
Slate|Сланцева|Łupkowy
Midnight|Опівнічна|Północny
Purple|Фіолетова|Fioletowy
Forest|Лісова|Leśny
Coffee|Кавова|Kawowy
Solarized|Solarized|Solarized
Petrol|Петрольна|Petrolowy
Paper|Паперова|Papierowy
Sky|Небесна|Błękitny
Mint|М’ятна|Miętowy
Lavender|Лавандова|Lawendowy
Rose|Рожева|Różany
Solarized light|Solarized світла|Solarized jasny
Dark themes|Темні теми|Ciemne motywy
Light themes|Світлі теми|Jasne motywy
Accent color|Колір акценту|Kolor akcentu
Buttons, highlights and the active tab. Kept when you switch themes.|Кнопки, підсвічування й активна вкладка. Зберігається, коли змінюєте тему.|Przyciski, wyróżnienia i aktywna karta. Zostaje po zmianie motywu.
Theme default|Як у темі|Domyślny dla motywu
Accent {0}|Акцент: {0}|Akcent: {0}
Custom accent color|Власний колір акценту|Własny kolor akcentu
Green|Зелений|Zielony
Teal|Бірюзовий|Morski
Cyan|Блакитний|Cyjan
Azure|Лазуровий|Lazurowy
Indigo|Індиго|Indygo
Violet|Фіалковий|Fiołkowy
Pink|Рожевий|Różowy
Crimson|Малиновий|Karmazynowy
Orange|Помаранчевий|Pomarańczowy
Amber|Бурштиновий|Bursztynowy
Lime|Лаймовий|Limonkowy
Gray|Сірий|Szary
Nothing to move|Нічого переміщувати|Nie ma czego przenosić
Those bookmarks are already in place.|Ці закладки вже на своїх місцях.|Te zakładki są już na swoich miejscach.
Couldn’t delete|Не вдалося видалити|Nie udało się usunąć
Couldn’t load bookmarks|Не вдалося завантажити закладки|Nie udało się wczytać zakładek
Moved {0} bookmark|Переміщено закладок: {0}|Przeniesiono zakładek: {0}
Moved {0} bookmarks|Переміщено закладок: {0}|Przeniesiono zakładek: {0}
{0} bookmark couldn’t be moved.|Не вдалося перемістити закладок: {0}.|Nie udało się przenieść zakładek: {0}.
{0} bookmarks couldn’t be moved.|Не вдалося перемістити закладок: {0}.|Nie udało się przenieść zakładek: {0}.
Couldn’t move {0} bookmark|Не вдалося перемістити закладок: {0}|Nie udało się przenieść zakładek: {0}
Couldn’t move {0} bookmarks|Не вдалося перемістити закладок: {0}|Nie udało się przenieść zakładek: {0}
Deleted {0} bookmark|Видалено закладок: {0}|Usunięto zakładek: {0}
Deleted {0} bookmarks|Видалено закладок: {0}|Usunięto zakładek: {0}
Clear filter|Очистити фільтр|Wyczyść filtr
{0} matches|Збігів: {0}|Dopasowania: {0}
{0} bookmarks|Закладок: {0}|Zakładek: {0}
Open settings|Відкрити налаштування|Otwórz ustawienia
Add a Gemini API key in Settings → AI to sort with AI.|Додайте ключ Gemini API у Налаштування → ШІ, щоб сортувати за допомогою ШІ.|Dodaj klucz Gemini API w Ustawienia → AI, aby sortować z AI.
Bookmark name|Назва закладки|Nazwa zakładki
Bookmark URL|Адреса закладки|Adres zakładki
Find bookmarks saved more than once and keep just one copy.|Знайдіть закладки, збережені кілька разів, і залиште лише одну копію.|Znajdź zakładki zapisane więcej niż raz i zachowaj tylko jedną kopię.
No duplicates here|Дублікатів немає|Brak duplikatów
Every bookmark points to a unique page.|Кожна закладка веде на окрему сторінку.|Każda zakładka prowadzi do innej strony.
Nothing to review here.|Тут нічого переглядати.|Nie ma tu nic do przejrzenia.
Remove {0} duplicates?|Видалити дублікати ({0})?|Usunąć duplikaty ({0})?
The oldest copy of each bookmark is kept. You can undo this right after.|Найстаріша копія кожної закладки залишиться. Це можна одразу скасувати.|Najstarsza kopia każdej zakładki zostanie zachowana. Możesz to od razu cofnąć.
Remove duplicates|Видалити дублікати|Usuń duplikaty
Gemini API key needed|Потрібен ключ Gemini API|Potrzebny klucz Gemini API
AI couldn’t decide|ШІ не зміг вирішити|AI nie potrafiło zdecydować
Keep the oldest copy, remove the rest|Залишити найстарішу копію, решту видалити|Zachowaj najstarszą kopię, usuń resztę
Keep oldest|Залишити найстарішу|Zachowaj najstarszą
Keep “{0}” and remove {1} others.|Залишити «{0}» і видалити решту ({1}).|Zachowaj „{0}” i usuń pozostałe ({1}).
one copy|одну копію|jedną kopię
Keep “{0}”. Nothing to remove.|Залишити «{0}». Видаляти нічого.|Zachowaj „{0}”. Nie ma nic do usunięcia.
Apply|Застосувати|Zastosuj
Keep|Залишити|Zachowaj
Keep only this|Залишити лише цю|Zachowaj tylko tę
Show {0} more|Показати ще {0}|Pokaż jeszcze {0}
Find bookmark folder|Знайти теку закладок|Znajdź folder zakładek
Find a folder…|Знайти теку…|Znajdź folder…
No folders found.|Тек не знайдено.|Nie znaleziono folderów.
Create “{0}” in {1}|Створити «{0}» у {1}|Utwórz „{0}” w {1}
Create “{0}”|Створити «{0}»|Utwórz „{0}”
Choose a folder|Виберіть теку|Wybierz folder
Choose a folder…|Виберіть теку…|Wybierz folder…
Merge into|Об’єднати з|Scal z
Merge this folder into|Об’єднати цю теку з|Scal ten folder z
Choose two folders to merge.|Виберіть дві теки для об’єднання.|Wybierz dwa foldery do scalenia.
Choose a different folder to merge into.|Виберіть іншу теку для об’єднання.|Wybierz inny folder do scalenia.
A folder cannot be merged into a folder inside it.|Теку не можна об’єднати з текою всередині неї.|Folderu nie można scalić z folderem w jego wnętrzu.
{0} of {1}|{0} з {1}|{0} z {1}
Find a snapshot|Знайти знімок|Znajdź migawkę
Find a snapshot…|Знайти знімок…|Znajdź migawkę…
No snapshots match “{0}”.|Немає знімків, що відповідають «{0}».|Brak migawek pasujących do „{0}”.
Download|Завантажити|Pobierz
Dismiss message|Закрити повідомлення|Zamknij komunikat
Confirm|Підтвердити|Potwierdź
Exact|Точні|Dokładne
Same page, ignoring http/https, www, trailing slashes and tracking parameters.|Та сама сторінка без урахування http/https, www, кінцевих скісних рисок і параметрів відстеження.|Ta sama strona bez względu na http/https, www, końcowe ukośniki i parametry śledzenia.
Similar|Схожі|Podobne
Same address with different query parameters. Often the same page, sometimes not.|Та сама адреса з іншими параметрами запиту. Часто це та сама сторінка, але не завжди.|Ten sam adres z innymi parametrami zapytania. Często ta sama strona, ale nie zawsze.
Same site|Той самий сайт|Ta sama witryna
Many bookmarks from one website. Not duplicates, but worth a look when cleaning up.|Багато закладок з одного сайту. Це не дублікати, але їх варто переглянути під час прибирання.|Wiele zakładek z jednej witryny. To nie duplikaty, ale warto je przejrzeć przy porządkach.
Light|Світла|Jasny
Move {0}|Перемістити {0}|Przenieś {0}
Choose a different folder|Вибрати іншу теку|Wybierz inny folder
Bookmarks tree|Дерево закладок|Drzewo zakładek
Add your Gemini API key in Settings to use AI features.|Додайте ключ Gemini API в налаштуваннях, щоб користуватися функціями ШІ.|Dodaj klucz Gemini API w ustawieniach, aby korzystać z funkcji AI.
Couldn’t reach Gemini. Check your internet connection.|Не вдалося зв’язатися з Gemini. Перевірте з’єднання з інтернетом.|Nie udało się połączyć z Gemini. Sprawdź połączenie z internetem.
Your Gemini API key was rejected. Check it in Settings.|Ключ Gemini API відхилено. Перевірте його в налаштуваннях.|Klucz Gemini API został odrzucony. Sprawdź go w ustawieniach.
The model “{0}” isn’t available for your key. Pick another one in Settings.|Модель «{0}» недоступна для вашого ключа. Виберіть іншу в налаштуваннях.|Model „{0}” nie jest dostępny dla Twojego klucza. Wybierz inny w ustawieniach.
Gemini rate limit reached. Wait a minute and try again.|Досягнуто ліміту запитів Gemini. Зачекайте хвилину й спробуйте знову.|Osiągnięto limit zapytań Gemini. Odczekaj minutę i spróbuj ponownie.
Gemini returned an error ({0}).|Gemini повернув помилку ({0}).|Gemini zwrócił błąd ({0}).
Gemini declined this request. Try different input.|Gemini відхилив цей запит. Спробуйте інші дані.|Gemini odrzucił to zapytanie. Spróbuj innych danych.
The AI response was cut off. Try again with fewer bookmarks.|Відповідь ШІ обірвалася. Спробуйте з меншою кількістю закладок.|Odpowiedź AI została ucięta. Spróbuj z mniejszą liczbą zakładek.
The AI returned an unexpected response. Please try again.|ШІ повернув неочікувану відповідь. Спробуйте ще раз.|AI zwróciło nieoczekiwaną odpowiedź. Spróbuj ponownie.
The AI couldn’t pick a folder for this page. Try adding a note.|ШІ не зміг підібрати теку для цієї сторінки. Спробуйте додати нотатку.|AI nie potrafiło dobrać folderu dla tej strony. Spróbuj dodać notatkę.
The AI response referenced an unknown bookmark. Please try again.|Відповідь ШІ посилається на невідому закладку. Спробуйте ще раз.|Odpowiedź AI odwołuje się do nieznanej zakładki. Spróbuj ponownie.
This bookmark was moved manually. Its current location has been kept.|Цю закладку переміщено вручну. Її поточне місце збережено.|Tę zakładkę przeniesiono ręcznie. Jej obecne miejsce zostało zachowane.
Enable bookmark access in the Bookmarks tab first.|Спершу надайте доступ до закладок на вкладці «Закладки».|Najpierw włącz dostęp do zakładek na karcie „Zakładki”.
This page cannot be bookmarked.|Цю сторінку не можна додати в закладки.|Tej strony nie można dodać do zakładek.
No matching folder found. Choose a folder in Bookmarks → Save page, or configure Gemini.|Відповідної теки не знайдено. Виберіть теку в Закладки → Зберегти сторінку або налаштуйте Gemini.|Nie znaleziono pasującego folderu. Wybierz folder w Zakładki → Zapisz stronę albo skonfiguruj Gemini.
Bookmark sorted|Закладку впорядковано|Zakładka uporządkowana
Bookmark not sorted|Закладку не впорядковано|Nie uporządkowano zakładki
Could not undo|Не вдалося скасувати|Nie udało się cofnąć
Could not save bookmark|Не вдалося зберегти закладку|Nie udało się zapisać zakładki
Bookmark page in suggested folder|Додати сторінку в закладки у запропоновану теку|Dodaj stronę do zakładek w sugerowanym folderze
Bookmark link in suggested folder|Додати посилання в закладки у запропоновану теку|Dodaj link do zakładek w sugerowanym folderze
Save page to Side Buddy Manager|Зберегти сторінку в Side Buddy Manager|Zapisz stronę w Side Buddy Manager
Save link to Side Buddy Manager|Зберегти посилання в Side Buddy Manager|Zapisz link w Side Buddy Manager
Side Buddy Manager search|Пошук у Side Buddy Manager|Wyszukiwanie w Side Buddy Manager
Undone|Скасовано|Cofnięto
Use an http, https, ftp or file URL.|Використовуйте адресу http, https, ftp або file.|Użyj adresu http, https, ftp lub file.
Choose a writable bookmark folder.|Виберіть теку закладок, доступну для запису.|Wybierz folder zakładek z możliwością zapisu.
Browser roots and managed bookmarks cannot be moved.|Кореневі теки браузера й керовані закладки не можна переміщувати.|Folderów głównych przeglądarki i zarządzanych zakładek nie można przenosić.
A folder cannot be moved inside itself.|Теку не можна перемістити в неї саму.|Folderu nie można przenieść do niego samego.
Browser roots and managed bookmarks cannot be deleted.|Кореневі теки браузера й керовані закладки не можна видаляти.|Folderów głównych przeglądarki i zarządzanych zakładek nie można usuwać.
Enter a title.|Введіть назву.|Wpisz nazwę.
Choose a writable folder.|Виберіть теку, доступну для запису.|Wybierz folder z możliwością zapisu.
This item cannot be edited.|Цей елемент не можна редагувати.|Tego elementu nie można edytować.
This folder cannot be sorted.|Цю теку не можна впорядкувати.|Tego folderu nie można posortować.
Could not open the page.|Не вдалося відкрити сторінку.|Nie udało się otworzyć strony.
Page capture timed out. Please try again.|Час створення знімка сторінки вичерпано. Спробуйте ще раз.|Upłynął limit czasu przechwytywania strony. Spróbuj ponownie.
Page loading timed out. Open the page to check it, then try again.|Час завантаження сторінки вичерпано. Відкрийте сторінку, щоб перевірити її, і спробуйте ще раз.|Upłynął limit czasu wczytywania strony. Otwórz stronę, aby ją sprawdzić, i spróbuj ponownie.
The page is too large for one full-page image. Choose PDF or HTML archive.|Сторінка завелика для одного зображення. Виберіть документ PDF або HTML-архів.|Strona jest zbyt duża na jeden obraz. Wybierz dokument PDF lub archiwum HTML.
The page navigated during capture. Please try again.|Під час створення знімка сторінка перейшла на іншу адресу. Спробуйте ще раз.|Podczas przechwytywania strona przeszła pod inny adres. Spróbuj ponownie.
A snapshot is already being captured. Please wait.|Знімок уже створюється. Зачекайте.|Migawka jest już tworzona. Zaczekaj.
Snapshots support http and https pages without credentials in the URL.|Знімки підтримують сторінки http і https без облікових даних в адресі.|Migawki obsługują strony http i https bez danych logowania w adresie.
This snapshot is empty or exceeds the 80 MB limit. Try another format.|Цей знімок порожній або перевищує ліміт 80 МБ. Спробуйте інший формат.|Ta migawka jest pusta lub przekracza limit 80 MB. Spróbuj innego formatu.
The snapshot could not be saved.|Не вдалося зберегти знімок.|Nie udało się zapisać migawki.
Snapshot file is missing.|Файл знімка відсутній.|Brakuje pliku migawki.
Updating the background service. Reopen Side Buddy Manager from its toolbar icon.|Оновлюємо фоновий сервіс. Знову відкрийте Side Buddy Manager значком на панелі інструментів.|Aktualizowanie usługi w tle. Otwórz ponownie Side Buddy Manager ikoną na pasku narzędzi.
The panel and background versions do not match. Reload Side Buddy Manager in chrome://extensions, then reopen the panel.|Версії панелі й фонового сервісу не збігаються. Перезавантажте Side Buddy Manager на chrome://extensions, а потім знову відкрийте панель.|Wersje panelu i usługi w tle się nie zgadzają. Przeładuj Side Buddy Manager w chrome://extensions, a potem otwórz panel ponownie.
Local activity storage could not be opened ({0}). Restart Chrome; if this persists, export a backup from Settings → Data.|Не вдалося відкрити локальне сховище активності ({0}). Перезапустіть Chrome; якщо проблема не зникне, експортуйте резервну копію в Налаштування → Дані.|Nie udało się otworzyć lokalnego magazynu aktywności ({0}). Uruchom ponownie Chrome; jeśli problem nie zniknie, wyeksportuj kopię zapasową w Ustawienia → Dane.
Search library too large for this AI request. Use local search to narrow it down.|Бібліотека для пошуку завелика для цього запиту до ШІ. Звузьте її за допомогою локального пошуку.|Biblioteka wyszukiwania jest zbyt duża dla tego zapytania AI. Zawęź ją wyszukiwaniem lokalnym.
Cannot create a restorable backup. Try exporting one workspace. {0}|Не вдалося створити резервну копію, яку можна відновити. Спробуйте експортувати один простір. {0}|Nie można utworzyć kopii zapasowej możliwej do przywrócenia. Spróbuj wyeksportować jeden obszar. {0}
Choose a drop position for the new window.|Виберіть місце, куди перетягнути нове вікно.|Wybierz miejsce upuszczenia dla nowego okna.
Duplicates changed since this review. Analyze again before applying.|Після перегляду дублікати змінилися. Повторіть аналіз перед застосуванням.|Duplikaty zmieniły się od podglądu. Przeanalizuj ponownie przed zastosowaniem.
Remove up to 100 duplicates at once.|Видаляйте не більше 100 дублікатів за раз.|Usuwaj maksymalnie 100 duplikatów naraz.
Choose an open tab to move.|Виберіть відкриту вкладку для переміщення.|Wybierz otwartą kartę do przeniesienia.
This tab has already moved.|Цю вкладку вже переміщено.|Ta karta została już przeniesiona.
Choose a normal Chrome window.|Виберіть звичайне вікно Chrome.|Wybierz zwykłe okno Chrome.
Choose a tab or folder.|Виберіть вкладку або теку.|Wybierz kartę lub folder.
Chrome could not put the tabs in this window to sleep.|Chrome не вдалося приспати вкладки в цьому вікні.|Chrome nie mógł uśpić kart w tym oknie.
Chrome did not pin the tab. Try again after finishing any tab drag.|Chrome не закріпив вкладку. Спробуйте ще раз після завершення перетягування вкладок.|Chrome nie przypiął karty. Spróbuj ponownie po zakończeniu przeciągania kart.
Chrome did not unpin the tab. Try again after finishing any tab drag.|Chrome не відкріпив вкладку. Спробуйте ще раз після завершення перетягування вкладок.|Chrome nie odpiął karty. Spróbuj ponownie po zakończeniu przeciągania kart.
Duplicate snapshot IDs in full backup.|Повторні ID знімків у повній резервній копії.|Powtórzone ID migawek w pełnej kopii zapasowej.
Duplicate trash IDs in full backup.|Повторні ID кошика в повній резервній копії.|Powtórzone ID kosza w pełnej kopii zapasowej.
Duplicate open tab references in full backup.|Повторні посилання на відкриті вкладки в повній резервній копії.|Powtórzone odwołania do otwartych kart w pełnej kopii zapasowej.
Duplicate activity IDs in full backup.|Повторні ID активності в повній резервній копії.|Powtórzone ID aktywności w pełnej kopii zapasowej.
Duplicate summary days in full backup.|Повторні дні підсумків у повній резервній копії.|Powtórzone dni podsumowań w pełnej kopii zapasowej.
Duplicate time rule IDs in full backup.|Повторні ID правил часу в повній резервній копії.|Powtórzone ID reguł czasu w pełnej kopii zapasowej.
Restore was interrupted. Reopen the extension to recover the previous data.|Відновлення перервано. Знову відкрийте розширення, щоб повернути попередні дані.|Przywracanie zostało przerwane. Otwórz ponownie rozszerzenie, aby odzyskać poprzednie dane.
Removed {0} duplicates.|Видалено дублікатів: {0}.|Usunięto duplikatów: {0}.
{0} of sound|Звук: {0}|Dźwięk: {0}
Ungrouped|Без групи|Bez grupy
Unmatched|Без правила|Bez reguły
All links|Усі посилання|Wszystkie linki
Find in Side Buddy Manager|Пошук у Side Buddy Manager|Szukaj w Side Buddy Manager
{0} B|{0} Б|{0} B
{0} KB|{0} КБ|{0} KB
{0} MB|{0} МБ|{0} MB
{0} GB|{0} ГБ|{0} GB
Tasks and habits|Завдання і звички|Zadania i nawyki
A Tasks view next to Tabs, Bookmarks and Tracker: to-dos with deadlines and reminders, and habits you tick off day by day.|Вкладка «Завдання» поруч із вкладками, закладками й трекером: справи з дедлайнами та нагадуваннями і звички, які ви відмічаєте день за днем.|Widok „Zadania” obok kart, zakładek i trackera: sprawy z terminami i przypomnieniami oraz nawyki odhaczane dzień po dniu.
Tasks can belong to a workspace, a folder or a tab, or to nothing at all. Folders show how many open tasks they hold. Reminders use Chrome notifications, which Chrome asks about the first time you set one. Turning this off hides the view and stops reminders; your tasks are kept.|Завдання можна прив’язати до простору, теки чи вкладки або залишити без прив’язки. Теки показують, скільки в них відкритих завдань. Нагадування працюють через сповіщення Chrome — дозвіл Chrome запитає, коли ви вперше встановите нагадування. Якщо вимкнути, вкладка зникне й нагадування зупиняться; завдання збережуться.|Zadanie może należeć do obszaru, folderu lub karty albo do niczego. Foldery pokazują, ile mają otwartych zadań. Przypomnienia korzystają z powiadomień Chrome — Chrome zapyta o zgodę przy pierwszym przypomnieniu. Wyłączenie ukrywa widok i zatrzymuje przypomnienia; zadania zostają.
Today’s tasks in the tabs view|Завдання на сьогодні у списку вкладок|Dzisiejsze zadania w widoku kart
Lists overdue and due-today tasks of the open workspace and habits not yet ticked, before or after the pinned tabs.|Показує прострочені й сьогоднішні завдання відкритого простору та ще не відмічені звички — перед закріпленими вкладками або після них.|Pokazuje zaległe i dzisiejsze zadania otwartego obszaru oraz nieodhaczone nawyki — przed przypiętymi kartami lub po nich.
Rows before scrolling|Рядків до прокрутки|Wierszy przed przewijaniem
How many tasks and habits the list in the tabs view shows at once. When there are more, the list scrolls inside.|Скільки завдань і звичок список у вкладках показує одночасно. Якщо їх більше, список прокручується всередині.|Ile zadań i nawyków lista w widoku kart pokazuje naraz. Gdy jest ich więcej, lista przewija się w środku.
Before pinned tabs|Перед закріпленими|Przed przypiętymi
After pinned tabs|Після закріплених|Po przypiętych
Add task|Додати завдання|Dodaj zadanie
Tasks|Завдання|Zadania
{0} to do today|На сьогодні: {0}|Na dziś: {0}
Every day|Щодня|Codziennie
Every week|Щотижня|Co tydzień
Every month|Щомісяця|Co miesiąc
Every {0} days|Кожні {0} дн.|Co {0} dni
Every {0} weeks|Кожні {0} тиж.|Co {0} tyg.
Every {0} months|Кожні {0} міс.|Co {0} mies.
Skipped|Пропущено навмисно|Pominięto celowo
Missed|Не виконано|Nie wykonano
Not marked|Не відмічено|Nie oznaczono
Days of {0}|Дні звички «{0}»|Dni nawyku „{0}”
No project|Без проєкту|Bez projektu
Give the task a name.|Дайте завданню назву.|Nadaj zadaniu nazwę.
Saved. Chrome did not allow notifications, so the reminder shows only in the panel.|Збережено. Chrome не дозволив сповіщення, тому нагадування буде видно лише в панелі.|Zapisano. Chrome nie zezwolił na powiadomienia, więc przypomnienie będzie widoczne tylko w panelu.
Edit habit|Редагувати звичку|Edytuj nawyk
Edit task|Редагувати завдання|Edytuj zadanie
New habit|Нова звичка|Nowy nawyk
New task|Нове завдання|Nowe zadanie
Something you repeat and tick off day by day.|Те, що ви повторюєте й відмічаєте день за днем.|Coś, co powtarzasz i odhaczasz dzień po dniu.
Something to get done, with an optional deadline.|Те, що треба зробити, — за бажанням із дедлайном.|Coś do zrobienia, opcjonalnie z terminem.
Upload a picture|Завантажити картинку|Wgraj obrazek
Habit name|Назва звички|Nazwa nawyku
Task name|Назва завдання|Nazwa zadania
Emoji|Емодзі|Emoji
Remove icon|Прибрати іконку|Usuń ikonę
Schedule|Розклад|Harmonogram
Chosen days|Вибрані дні|Wybrane dni
Times a week|Разів на тиждень|Razy w tygodniu
How many times a week|Скільки разів на тиждень|Ile razy w tygodniu
Daily amount|Кількість на день|Ilość dziennie
Unit|Одиниця|Jednostka
glasses|склянок|szklanek
Remind me at|Нагадати о|Przypomnij o
No reminder|Немає|Brak
Deadline|Дедлайн|Termin
Time|Час|Godzina
Clear deadline|Прибрати дедлайн|Usuń termin
Reminder|Нагадування|Przypomnienie
At the deadline|У момент дедлайну|W chwili terminu
10 minutes before|За 10 хвилин|10 minut wcześniej
1 hour before|За 1 годину|1 godzinę wcześniej
1 day before|За 1 день|1 dzień wcześniej
2 days before|За 2 дні|2 dni wcześniej
1 week before|За 1 тиждень|1 tydzień wcześniej
Priority|Пріоритет|Priorytet
No priority|Немає|Brak
Urgent|Терміновий|Pilny
High|Високий|Wysoki
Normal|Звичайний|Normalny
Low|Низький|Niski
Without a time, the reminder counts from 09:00 on the deadline day.|Якщо час не вказано, нагадування рахується від 09:00 у день дедлайну.|Bez godziny przypomnienie liczy się od 09:00 w dniu terminu.
Repeat|Повтор|Powtarzanie
Does not repeat|Не повторюється|Nie powtarza się
Colour|Колір|Kolor
Linked pages|Прив’язані сторінки|Powiązane strony
Remove link|Прибрати посилання|Usuń link
Delete for good?|Видалити назавжди?|Usunąć na dobre?
Today’s tasks|Завдання на сьогодні|Dzisiejsze zadania
Add one to {0}|Додати один раз до «{0}»|Dodaj jeden do „{0}”
Complete {0}|Виконати «{0}»|Wykonaj „{0}”
Overdue|Прострочені|Zaległe
Upcoming|Найближчі|Nadchodzące
No deadline|Без дедлайну|Bez terminu
Completed|Виконані|Wykonane
Mark {0} not done|Позначити «{0}» як невиконане|Oznacz „{0}” jako niewykonane
Reminder set|Нагадування встановлено|Przypomnienie ustawione
Open linked pages|Відкрити прив’язані сторінки|Otwórz powiązane strony
Weeks in a row|Тижнів поспіль|Tygodni z rzędu
Days in a row|Днів поспіль|Dni z rzędu
Done in this period|Виконано за цей період|Wykonano w tym okresie
{0} of {1} this week|{0} із {1} цього тижня|{0} z {1} w tym tygodniu
Undo skip|Скасувати пропуск|Cofnij pominięcie
Skip today|Пропустити сьогодні|Pomiń dziś
One less|На один менше|O jeden mniej
All projects|Усі проєкти|Wszystkie projekty
Habits|Звички|Nawyki
Period|Період|Okres
1 year|1 рік|1 rok
{0} days|{0} днів|{0} dni
Add a task|Додати завдання одним рядком|Dodaj zadanie jednym wierszem
Add a task and press Enter|Напишіть завдання й натисніть Enter|Wpisz zadanie i naciśnij Enter
No tasks yet. Type one above, or use + for a deadline, reminder and project.|Завдань ще немає. Напишіть завдання вище або натисніть +, щоб задати дедлайн, нагадування і проєкт.|Nie ma jeszcze zadań. Wpisz zadanie powyżej albo użyj +, aby ustawić termin, przypomnienie i projekt.
Clear completed|Очистити виконані|Wyczyść wykonane
Delete for good? ({0})|Видалити назавжди? ({0})|Usunąć na dobre? ({0})
No habits yet. Use + to add something you want to do regularly.|Звичок ще немає. Натисніть +, щоб додати те, що хочете робити регулярно.|Nie ma jeszcze nawyków. Użyj +, aby dodać coś, co chcesz robić regularnie.
Click a square to mark that day. Right-click to skip it without breaking the streak.|Клацніть квадратик, щоб відмітити день. Клацніть правою кнопкою, щоб пропустити його без втрати серії.|Kliknij kwadrat, aby oznaczyć dzień. Kliknij prawym przyciskiem, aby go pominąć bez przerywania serii.
{0} open tasks, {1} overdue|Відкритих завдань: {0}, прострочених: {1}|Otwarte zadania: {0}, zaległe: {1}
{0} open tasks|Відкритих завдань: {0}|Otwarte zadania: {0}
This task no longer exists.|Цього завдання вже немає.|To zadanie już nie istnieje.
Too many tasks. Delete finished ones first.|Забагато завдань. Спершу видаліть виконані.|Za dużo zadań. Najpierw usuń wykonane.
Habits are marked per day.|Звички відмічаються по днях.|Nawyki oznacza się dzień po dniu.
Only habits are marked per day.|По днях відмічаються лише звички.|Dzień po dniu oznacza się tylko nawyki.
A day ahead cannot be marked yet.|Майбутній день ще не можна відмітити.|Przyszłego dnia nie można jeszcze oznaczyć.
Choose an image file.|Виберіть файл зображення.|Wybierz plik obrazu.
This image could not be read.|Не вдалося прочитати це зображення.|Nie udało się odczytać tego obrazu.
Could not change Tasks. Please try again.|Не вдалося змінити налаштування завдань. Спробуйте ще раз.|Nie udało się zmienić ustawień zadań. Spróbuj ponownie.
Did you do it today?|Ви зробили це сьогодні?|Czy zrobiłeś to dzisiaj?
Due {0}|Дедлайн: {0}|Termin: {0}
Task reminder|Нагадування про завдання|Przypomnienie o zadaniu
Snooze 1 hour|Відкласти на годину|Odłóż o godzinę
Snooze 15 minutes|Відкласти на 15 хвилин|Odłóż o 15 minut
Snooze 30 minutes|Відкласти на 30 хвилин|Odłóż o 30 minut
Snooze 3 hours|Відкласти на 3 години|Odłóż o 3 godziny
Snooze until tomorrow|Відкласти до завтра|Odłóż do jutra
Snooze reminders for|Відкладати нагадування на|Odkładaj przypomnienia o
What the second button on a reminder does. Until tomorrow puts a task off by a day; a habit or a daily reminder just waits for its next day.|Що робить друга кнопка в нагадуванні. «До завтра» переносить завдання на добу, а звичка чи щоденне нагадування просто чекає наступного дня.|Co robi drugi przycisk w przypomnieniu. „Do jutra” przesuwa zadanie o dobę, a nawyk lub codzienne przypomnienie po prostu czeka na następny dzień.
15 minutes|15 хвилин|15 minut
30 minutes|30 хвилин|30 minut
1 hour|1 година|1 godzina
3 hours|3 години|3 godziny
Until tomorrow|До завтра|Do jutra
{0} tasks and habits|Завдань і звичок: {0}|Zadania i nawyki: {0}
Dictate a task|Надиктувати завдання|Podyktuj zadanie
Check what was understood, then create the task.|Перевірте, що вдалося зрозуміти, і створіть завдання.|Sprawdź, co zostało zrozumiane, i utwórz zadanie.
Say it in one go; Gemini sorts out the project, the task and the deadline.|Скажіть усе одразу — Gemini сам розбере, де проєкт, де завдання, а де дедлайн.|Powiedz wszystko naraz — Gemini rozpozna projekt, zadanie i termin.
Allow the microphone in the small window that opened.|Дозвольте мікрофон у маленькому вікні, яке щойно відкрилося.|Zezwól na mikrofon w małym oknie, które się otworzyło.
Listening…|Слухаю…|Słucham…
Your words will appear here.|Тут з’являться ваші слова.|Tutaj pojawią się twoje słowa.
Working it out…|Розбираюся…|Analizuję…
How to say it|Як казати|Jak mówić
Project first, then the task, then the deadline:|Спочатку проєкт, потім завдання, потім дедлайн:|Najpierw projekt, potem zadanie, potem termin:
“Project Website. Send the report to the client. Tomorrow at three, remind me an hour before.”|«Проєкт Сайт. Надіслати звіт клієнту. Завтра о третій, нагадай за годину».|„Projekt Strona. Wysłać raport klientowi. Jutro o trzeciej, przypomnij godzinę wcześniej”.
Heard|Почуто|Usłyszano
Understand the corrected text|Розібрати виправлений текст|Przeanalizuj poprawiony tekst
Say it again|Сказати ще раз|Powiedz jeszcze raz
More options|Більше параметрів|Więcej opcji
Habit|Звичка|Nawyk
{0} d before|За {0} дн.|{0} d wcześniej
{0} h before|За {0} год|{0} godz. wcześniej
{0} min before|За {0} хв|{0} min wcześniej
Nothing was heard. Try again a little louder.|Нічого не вдалося почути. Спробуйте ще раз трохи голосніше.|Nic nie usłyszano. Spróbuj ponownie trochę głośniej.
The microphone is not allowed. Allow it and try again.|Мікрофон не дозволено. Дозвольте його і спробуйте ще раз.|Mikrofon nie jest dozwolony. Zezwól na niego i spróbuj ponownie.
Microphone|Мікрофон|Mikrofon
Ask again|Запитати ще раз|Zapytaj ponownie
Allow the microphone|Дозвольте мікрофон|Zezwól na mikrofon
Chrome is asking whether Side Buddy Manager may use the microphone. It is used only while you dictate a task.|Chrome запитує, чи може Side Buddy Manager користуватися мікрофоном. Він працює лише тоді, коли ви диктуєте завдання.|Chrome pyta, czy Side Buddy Manager może używać mikrofonu. Jest używany tylko podczas dyktowania zadania.
Microphone allowed|Мікрофон дозволено|Mikrofon dozwolony
Go back to the panel: it is listening now.|Поверніться до панелі — вона вже слухає.|Wróć do panelu — już słucha.
The microphone is blocked|Мікрофон заблоковано|Mikrofon jest zablokowany
Click the icon at the left of the address bar of this window, allow the microphone, then ask again.|Клацніть значок ліворуч в адресному рядку цього вікна, дозвольте мікрофон і запитайте ще раз.|Kliknij ikonę po lewej stronie paska adresu tego okna, zezwól na mikrofon i zapytaj ponownie.
Type to search…|Почніть вводити…|Zacznij pisać…
Nothing found|Нічого не знайдено|Nic nie znaleziono
Streak|Серія|Seria
Best|Рекорд|Rekord
The longest run so far|Найдовша серія за весь час|Najdłuższa seria do tej pory
Custom…|Власне…|Własne…
Once|Один раз|Raz
Day|День|Dzień
Reminder day|День нагадування|Dzień przypomnienia
Reminder time|Час нагадування|Godzina przypomnienia
Choose a day and a time for the reminder.|Виберіть день і час нагадування.|Wybierz dzień i godzinę przypomnienia.
Reminds you until the task is done.|Нагадує, доки завдання не виконано.|Przypomina, dopóki zadanie nie zostanie wykonane.
Dictation language|Мова диктування|Język dyktowania
The language you speak when dictating a task. It can differ from the language of the interface.|Мова, якою ви говорите, диктуючи завдання. Вона може відрізнятися від мови інтерфейсу.|Język, w którym mówisz, dyktując zadanie. Może różnić się od języka interfejsu.
Same as the interface|Як в інтерфейсі|Jak w interfejsie
Show less|Показати менше|Pokaż mniej
Task|Завдання|Zadanie
Add habit|Додати звичку|Dodaj nawyk
Add task “{0}”|Додати завдання «{0}»|Dodaj zadanie „{0}”
Add habit “{0}”|Додати звичку «{0}»|Dodaj nawyk „{0}”
Task added: {0}|Завдання додано: {0}|Dodano zadanie: {0}
Habit added: {0}|Звичку додано: {0}|Dodano nawyk: {0}
Find a task or type a new one…|Знайдіть завдання або впишіть нове…|Znajdź zadanie lub wpisz nowe…
Find a habit or type a new one…|Знайдіть звичку або впишіть нову…|Znajdź nawyk lub wpisz nowy…
No open tasks. Type a name and press Enter to add one.|Відкритих завдань немає. Впишіть назву й натисніть Enter, щоб додати.|Brak otwartych zadań. Wpisz nazwę i naciśnij Enter, aby dodać.
No habits yet. Type a name and press Enter to add one.|Звичок ще немає. Впишіть назву й натисніть Enter, щоб додати.|Nie ma jeszcze nawyków. Wpisz nazwę i naciśnij Enter, aby dodać.
Search by voice|Шукати голосом|Szukaj głosem
Stop and search|Зупинити й шукати|Zatrzymaj i szukaj
The recorder did not start. Try again.|Запис не почався. Спробуйте ще раз.|Nagrywanie się nie rozpoczęło. Spróbuj ponownie.
{0}× a month|{0}× на місяць|{0}× w miesiącu
{0}× a week|{0}× на тиждень|{0}× w tygodniu
Custom colour|Свій колір|Własny kolor
Shades|Відтінки|Odcienie
Name at least two steps.|Назвіть щонайменше два кроки.|Nazwij co najmniej dwa kroki.
The end date comes before the start date.|Дата завершення раніша за дату початку.|Data końca jest wcześniejsza niż data początku.
Success rate|Успішність|Skuteczność
Times done|Скільки разів виконано|Ile razy wykonano
Best streak|Найкраща серія|Najlepsza seria
Last done|Востаннє виконано|Ostatnio wykonano
Goal|Мета|Cel
Done once|Один раз|Jeden raz
An amount|Кількість|Ilość
Steps|Кроки|Kroki
Per tick|За позначку|Na odhaczenie
Count down: show what is left|Зворотний відлік: показувати, скільки лишилося|Odliczanie: pokazuj, ile zostało
Each tick marks the next step; the day is done when all are.|Кожна позначка відмічає наступний крок; день виконано, коли виконано всі.|Każde odhaczenie zalicza kolejny krok; dzień jest wykonany, gdy wszystkie są.
Step {0}|Крок {0}|Krok {0}
Remove step {0}|Прибрати крок {0}|Usuń krok {0}
Add a step|Додати крок|Dodaj krok
Times a month|Разів на місяць|Razy w miesiącu
Every few days|Раз на кілька днів|Co kilka dni
How many times a month|Скільки разів на місяць|Ile razy w miesiącu
Every how many days|Раз на скільки днів|Co ile dni
Counted from the start date, or from the day the habit was made.|Відлік від дати початку або від дня створення звички.|Liczone od daty początku albo od dnia utworzenia nawyku.
Next: {0}|Далі: {0}|Następnie: {0}
No days left in this schedule.|У цьому розкладі більше немає днів.|W tym harmonogramie nie ma już dni.
Category|Категорія|Kategoria
No category|Без категорії|Bez kategorii
New category|Нова категорія|Nowa kategoria
Category emoji|Емодзі категорії|Emoji kategorii
Part of the day|Час доби|Pora dnia
None chosen means any time of the day.|Якщо нічого не вибрано — будь-коли протягом дня.|Brak wyboru oznacza dowolną porę dnia.
On the days of the schedule. Next: {0}|У дні за розкладом. Наступне: {0}|W dni z harmonogramu. Następne: {0}
Tomorrow|Завтра|Jutro
Fewer options|Менше параметрів|Mniej opcji
Start date|Дата початку|Data początku
End date|Дата завершення|Data końca
Reminder text|Текст нагадування|Tekst przypomnienia
Numbers in the info bar|Числа в інформаційному рядку|Liczby na pasku informacji
Morning|Ранок|Rano
Afternoon|День|Popołudnie
Evening|Вечір|Wieczór
Tiles|Плитка|Kafelki
Grid|Сітка|Siatka
List|Список|Lista
By name|За назвою|Według nazwy
By streak|За серією|Według serii
Waiting first|Спершу невиконані|Najpierw oczekujące
Oldest first|Спершу давніші|Najpierw najstarsze
Due today|На сьогодні|Na dziś
Not done yet|Ще не виконані|Jeszcze niewykonane
This part of the day|Цей час доби|Ta pora dnia
All habits|Усі звички|Wszystkie nawyki
By part of the day|За часом доби|Według pory dnia
By category|За категорією|Według kategorii
No groups|Без груп|Bez grup
Done: {0}|Виконано: {0}|Wykonano: {0}
Months in a row|Місяців поспіль|Miesięcy z rzędu
{0} steps|{0} кроків|{0} kroków
Skip this day|Пропустити цей день|Pomiń ten dzień
Day to mark|День для позначки|Dzień do oznaczenia
{0} of {1} done today|{0} з {1} виконано сьогодні|{0} z {1} wykonano dziś
Layout|Вигляд|Układ
Habits on the screen|Звички на екрані|Nawyki na ekranie
Tick button|Кнопка позначки|Przycisk odhaczenia
Circle|Круглі|Okrągłe
Classic|Класичні|Klasyczne
Tick button on the left|Кнопка позначки зліва|Przycisk odhaczenia po lewej
Today’s progress ring|Кільце сьогоднішнього прогресу|Pierścień dzisiejszego postępu
Row of days to mark earlier days|Рядок днів, щоб позначати минулі дні|Rząd dni do oznaczania wcześniejszych dni
Day grid|Сітка днів|Siatka dni
Weekday labels|Назви днів тижня|Nazwy dni tygodnia
Month labels|Назви місяців|Nazwy miesięcy
Faint squares before the start|Бліді квадрати до початку|Blade kwadraty przed początkiem
Numbers beside a short grid|Числа біля короткої сітки|Liczby obok krótkiej siatki
Info bar|Інформаційний рядок|Pasek informacji
Tinted bar in the habit’s colour|Рядок у кольорі звички|Pasek w kolorze nawyku
Streak, total and last done are chosen for each habit in its editor.|Серію, загальну кількість і останнє виконання вибирають для кожної звички в її редакторі.|Serię, łączną liczbę i ostatnie wykonanie wybiera się dla każdego nawyku w jego edytorze.
Above the habits|Над звичками|Nad nawykami
Sorting|Сортування|Sortowanie
Schedule filter|Фільтр за розкладом|Filtr harmonogramu
Category filters|Фільтри категорій|Filtry kategorii
Show|Показувати|Pokazuj
Groups|Групи|Grupy
Parts of the day|Частини доби|Pory dnia
{0} begins at|{0} починається о|{0} zaczyna się o
The morning starts before the afternoon, and the afternoon before the evening.|Ранок має починатися раніше за день, а день — раніше за вечір.|Rano musi zaczynać się przed popołudniem, a popołudnie przed wieczorem.
The evening runs on past midnight until the morning begins.|Вечір триває після опівночі, доки не почнеться ранок.|Wieczór trwa po północy, aż zacznie się rano.
Categories|Категорії|Kategorie
Remove {0}|Прибрати {0}|Usuń {0}
Add category|Додати категорію|Dodaj kategorię
Removing a category leaves its habits as they are.|Видалення категорії не змінює її звичок.|Usunięcie kategorii nie zmienia jej nawyków.
Import from HabitPixel|Імпорт із HabitPixel|Importuj z HabitPixel
Bring habits and their history from a HabitPixel export file. Importing it again adds only the new days.|Перенесіть звички та їхню історію з файлу експорту HabitPixel. Повторний імпорт додає лише нові дні.|Przenieś nawyki i ich historię z pliku eksportu HabitPixel. Ponowny import dodaje tylko nowe dni.
This is not a HabitPixel export.|Це не файл експорту HabitPixel.|To nie jest plik eksportu HabitPixel.
The file has no habits to import.|У файлі немає звичок для імпорту.|W pliku nie ma nawyków do zaimportowania.
Imported {0} habits with {1} marked days.|Імпортовано звичок: {0}, позначених днів: {1}.|Zaimportowano nawyki: {0}, zaznaczone dni: {1}.
Skipped: {0}.|Пропущено: {0}.|Pominięto: {0}.
Any time|Будь-коли|Dowolna pora
Layout: {0}. Switch to {1}|Вигляд: {0}. Перемкнути на {1}|Układ: {0}. Przełącz na {1}
Habit view options|Параметри вигляду звичок|Opcje widoku nawyków
link|посилання|link
Every day and every AI recap.|Усі дні та всі AI-підсумки.|Wszystkie dni i wszystkie podsumowania AI.
Delete…|Видалити…|Usuń…
Delete rule|Видалити правило|Usuń regułę
My rules|Мої правила|Moje reguły
Each link|Кожне посилання|Każdy link
Covers up to {0}|Охоплює до {0}|Obejmuje do {0}
Copied {0} as text.|{0} скопійовано як текст.|Skopiowano {0} jako tekst.
A JSON file, kept apart from tab backups.|Файл JSON, окремо від резервних копій вкладок.|Plik JSON, osobno od kopii zapasowych kart.
Delete day…|Видалити день…|Usuń dzień…
Tracking is paused. Press play next to the date to resume.|Відстеження призупинено. Натисніть «відтворити» біля дати, щоб відновити.|Śledzenie wstrzymane. Naciśnij odtwarzanie obok daty, aby wznowić.
Group by|Групування:|Grupowanie:
Record activity|Записувати активність|Nagrywaj aktywność
Address detail|Деталізація адреси|Szczegółowość adresu
Without query|Без параметрів запиту|Bez parametrów zapytania
{0} as a JSON file, kept apart from tab backups.|{0} як файл JSON, окремо від резервних копій вкладок.|{0} jako plik JSON, osobno od kopii zapasowych kart.
Copy today as text|Копіювати сьогодні як текст|Kopiuj dzisiejszy dzień jako tekst
Sites and visit times, for pasting into a chat. No titles or full addresses.|Сайти й час відвідувань, щоб вставити в чат. Без назв і повних адрес.|Witryny i czasy wizyt do wklejenia w czacie. Bez tytułów i pełnych adresów.
Copy|Копіювати|Kopiuj
Delete {0}…|Видалити {0}…|Usuń {0}…
Delete all activity…|Видалити всю активність…|Usuń całą aktywność…
Deep work|Глибока робота|Głęboka praca
Tracking is paused. Press play next to the status to resume.|Відстеження призупинено. Натисніть «відтворити» біля статусу, щоб відновити.|Śledzenie wstrzymane. Naciśnij odtwarzanie obok stanu, aby wznowić.
Automatic (each tab’s folder)|Автоматично (тека кожної вкладки)|Automatycznie (folder każdej karty)
1 visit|1 відвідування|1 wizyta
1 link|1 посилання|1 link
{0} links|посилань: {0}|linki: {0}
Circle size is focused time. Drag, zoom or click a site.|Розмір кола — час у фокусі. Тягніть, масштабуйте або клацніть сайт.|Rozmiar koła to czas w fokusie. Przeciągnij, powiększ lub kliknij witrynę.
Tells typed addresses, searches, bookmarks and Back apart from links.|Відрізняє введені адреси, пошук, закладки й «Назад» від посилань.|Odróżnia wpisane adresy, wyszukiwania, zakładki i „Wstecz” od linków.
Tracking continues if it is on.|Відстеження триває, якщо воно ввімкнене.|Śledzenie trwa dalej, jeśli jest włączone.
Recording|Запис|Nagrywanie
Privacy|Приватність|Prywatność
One per line. Subdomains are excluded too. Saved when you leave the field.|По одному в рядку. Піддомени теж виключаються. Зберігається, коли ви залишаєте поле.|Jedna na wiersz. Subdomeny też są wykluczane. Zapisuje się po opuszczeniu pola.
Domain-only mode also replaces page titles with the domain. Workspace and folder labels are still recorded.|Режим «лише домен» також замінює назви сторінок доменом. Мітки робочих просторів і тек усе одно записуються.|Tryb „tylko domena” zastępuje też tytuły stron domeną. Etykiety obszarów roboczych i folderów nadal są zapisywane.
Delete activity for {0}?|Видалити активність за {0}?|Usunąć aktywność z {0}?
Delete all activity and AI recaps?|Видалити всю активність і AI-підсумки?|Usunąć całą aktywność i podsumowania AI?
Clear all activity|Очистити всю активність|Wyczyść całą aktywność
Rules label your time by site, past days included. The first match wins. See them in Links → Group by: My rules.|Правила позначають ваш час за сайтами, разом із минулими днями. Діє перший збіг. Дивіться їх у Посилання → Групування: Мої правила.|Reguły oznaczają Twój czas według witryn, także w minionych dniach. Wygrywa pierwsze dopasowanie. Zobacz je w Linki → Grupuj według: Moje reguły.
Address contains {0}|Адреса містить {0}|Adres zawiera {0}
New rule|Нове правило|Nowa reguła
Match|Збіг|Dopasowanie
Address contains|Адреса містить|Adres zawiera
Text in the address|Текст в адресі|Tekst w adresie
Without https://. Subdomains count too.|Без https://. Піддомени теж враховуються.|Bez https://. Subdomeny też się liczą.
Matches when the address contains this text.|Збігається, коли адреса містить цей текст.|Pasuje, gdy adres zawiera ten tekst.
Nothing recorded yet today.|Сьогодні ще нічого не записано.|Dziś jeszcze nic nie zapisano.
Nothing recorded on this day.|За цей день нічого не записано.|Tego dnia nic nie zapisano.
Open a web page and its time shows up here.|Відкрийте вебсторінку, і її час з’явиться тут.|Otwórz stronę, a jej czas pojawi się tutaj.
Tracking is paused. Resume it with the button above.|Відстеження призупинено. Відновіть його кнопкою вище.|Śledzenie wstrzymane. Wznów je przyciskiem powyżej.
Copy as text|Копіювати як текст|Kopiuj jako tekst
Regenerate|Створити знову|Wygeneruj ponownie
Summarize|Підсумувати|Podsumuj
Gemini writes a short recap of this day. You review what is sent first.|Gemini пише короткий підсумок цього дня. Спершу ви переглядаєте, що буде надіслано.|Gemini pisze krótkie podsumowanie tego dnia. Najpierw sprawdzasz, co zostanie wysłane.
Send this to Gemini?|Надіслати це в Gemini?|Wysłać to do Gemini?
Addresses at your privacy level, page titles, times, folder labels and time rules. Excluded domains are left out and no page content is read. This preview expires in 5 minutes.|Адреси на вашому рівні приватності, назви сторінок, час, мітки тек і правила часу. Виключені домени не надсилаються, вміст сторінок не читається. Цей перегляд діє 5 хвилин.|Adresy na Twoim poziomie prywatności, tytuły stron, czasy, etykiety folderów i reguły czasu. Wykluczone domeny są pomijane, a treść stron nie jest czytana. Ten podgląd wygasa po 5 minutach.
{0} left out|{0} пропущено|Pominięto {0}
New activity since this recap|Нова активність після цього підсумку|Nowa aktywność od tego podsumowania
Through {0}|До {0}|Do {0}
Bookmark filed|Закладку впорядковано|Zakładka uporządkowana
Bookmark not filed|Закладку не впорядковано|Nie uporządkowano zakładki
Turn on automatic filing in Filing settings to see moves here.|Увімкніть автоматичне впорядкування в налаштуваннях, щоб бачити тут переміщення.|Włącz automatyczne porządkowanie w Ustawieniach porządkowania, aby widzieć tu przeniesienia.
Check this link again|Перевірити це посилання ще раз|Sprawdź ten link ponownie
Workspaces imported.|Простори імпортовано.|Zaimportowano obszary.
Tabs opened: {0}|Відкрито вкладок: {0}|Otwarte karty: {0}
Tabs saved and closed: {0}|Збережено й закрито вкладок: {0}|Zapisane i zamknięte karty: {0}
Addresses saved: {0}|Збережено адрес: {0}|Zapisane adresy: {0}
Opened 1 tab|Відкрито 1 вкладку|Otwarto 1 kartę
Open 1 bookmark|Відкрити 1 закладку|Otwórz 1 zakładkę
Open {0} bookmarks|Відкрити закладки ({0})|Otwórz zakładki ({0})
1 newer copy will be deleted. You can undo right after.|1 новішу копію буде видалено. Це можна одразу скасувати.|1 nowsza kopia zostanie usunięta. Możesz to od razu cofnąć.
{0} newer copies will be deleted. You can undo right after.|Новіші копії ({0}) буде видалено. Це можна одразу скасувати.|Nowsze kopie ({0}) zostaną usunięte. Możesz to od razu cofnąć.
Recheck 1 problem|Перевірити 1 проблему ще раз|Sprawdź ponownie 1 problem
1 bookmark, including subfolders. You review the move before it is applied.|1 закладка, включно з підтеками. Ви переглянете переміщення, перш ніж його буде застосовано.|1 zakładka, łącznie z podfolderami. Przejrzysz przeniesienie, zanim zostanie zastosowane.
1 bookmark|1 закладка|1 zakładka
1 folder|1 тека|1 folder
{0} folders|Тек: {0}|Foldery: {0}
Folders: {0}|Тек: {0}|Foldery: {0}
The bookmark inside goes too. You can undo right after.|Закладка всередині теж буде видалена. Це можна одразу скасувати.|Zakładka w środku też zostanie usunięta. Możesz to od razu cofnąć.
Its {0} bookmarks go too. You can undo right after.|Її закладки ({0}) теж будуть видалені. Це можна одразу скасувати.|Jego zakładki ({0}) też zostaną usunięte. Możesz to od razu cofnąć.
1 bookmark inside them goes too. You can undo right after.|1 закладка всередині теж буде видалена. Це можна одразу скасувати.|1 zakładka w środku też zostanie usunięta. Możesz to od razu cofnąć.
{0} bookmarks inside them go too. You can undo right after.|Закладки всередині ({0}) теж будуть видалені. Це можна одразу скасувати.|Zakładki w środku ({0}) też zostaną usunięte. Możesz to od razu cofnąć.
1 match|1 збіг|1 wynik
You review the move before it is applied.|Ви переглянете переміщення, перш ніж його буде застосовано.|Przejrzysz przeniesienie, zanim zostanie zastosowane.
1 newer copy will be deleted. You can undo this right after.|1 новішу копію буде видалено. Це можна одразу скасувати.|1 nowsza kopia zostanie usunięta. Możesz to od razu cofnąć.
Delete 1 copy|Видалити 1 копію|Usuń 1 kopię
Ask AI needs a Gemini key.|Для «Запитати ШІ» потрібен ключ Gemini.|Funkcja „Zapytaj AI” wymaga klucza Gemini.
Keep “{0}” and remove the other copy.|Залишити «{0}» і видалити іншу копію.|Zachowaj „{0}” i usuń drugą kopię.
Keep the oldest copies|Залишити найстаріші копії|Zostaw najstarsze kopie
Delete folder “{0}”?|Видалити теку «{0}»?|Usunąć folder „{0}”?
Delete “{0}”?|Видалити «{0}»?|Usunąć „{0}”?
Delete {0} folders?|Видалити теки ({0})?|Usunąć foldery ({0})?
Delete {0} bookmarks and {1} folders?|Видалити закладки ({0}) і теки ({1})?|Usunąć zakładki ({0}) i foldery ({1})?
{0} bookmarks inside the folders go too. You can undo right after.|Закладки всередині тек ({0}) теж буде видалено. Це можна одразу скасувати.|Zakładki w folderach ({0}) też zostaną usunięte. Możesz to od razu cofnąć.
You can undo right after.|Це можна одразу скасувати.|Możesz to od razu cofnąć.
Automatic filing is off. New bookmarks stay where Chrome puts them.|Автоматичне впорядкування вимкнено. Нові закладки залишаються там, куди їх кладе Chrome.|Automatyczne porządkowanie jest wyłączone. Nowe zakładki zostają tam, gdzie umieści je Chrome.
No matching folder found. Pick one in Save page, or add a Gemini key.|Відповідної теки не знайдено. Виберіть її в «Зберегти сторінку» або додайте ключ Gemini.|Nie znaleziono pasującego folderu. Wybierz go w „Zapisz stronę” albo dodaj klucz Gemini.
Keep the oldest copy of each page?|Залишити найстарішу копію кожної сторінки?|Zachować najstarszą kopię każdej strony?
{0} newer copies will be deleted. You can undo this right after.|Новіші копії ({0}) буде видалено. Це можна одразу скасувати.|Nowsze kopie ({0}) zostaną usunięte. Możesz to od razu cofnąć.
Delete {0} copies|Видалити копії: {0}|Usuń kopie: {0}
Oldest|Найстаріша|Najstarsza
Folders are suggested from sites you already saved. A Gemini key makes the suggestions smarter.|Теки пропонуються за сайтами, які ви вже зберегли. Ключ Gemini робить пропозиції розумнішими.|Foldery są proponowane na podstawie zapisanych już witryn. Klucz Gemini sprawia, że propozycje są trafniejsze.
AI sort needs a Gemini key. Titles and links are sent to Gemini.|Для сортування ШІ потрібен ключ Gemini. Назви й посилання надсилаються в Gemini.|Sortowanie AI wymaga klucza Gemini. Tytuły i linki są wysyłane do Gemini.
{0} bookmarks, including subfolders. You review every move before it is applied.|{0} закладок, разом із підтеками. Кожне переміщення ви переглядаєте перед застосуванням.|{0} zakładek, łącznie z podfolderami. Każde przeniesienie przeglądasz przed zastosowaniem.
Add Gemini key|Додати ключ Gemini|Dodaj klucz Gemini
Grouping with AI needs a Gemini key.|Для групування з ШІ потрібен ключ Gemini.|Grupowanie z AI wymaga klucza Gemini.
AI sort needs a Gemini key.|Для сортування ШІ потрібен ключ Gemini.|Sortowanie AI wymaga klucza Gemini.
Keep oldest in all|Залишити найстаріші скрізь|Zachowaj najstarsze wszędzie
Ask AI which copy to keep|Запитати ШІ, яку копію залишити|Zapytaj AI, którą kopię zachować
Saves the tab you are looking at.|Зберігає вкладку, яку ви переглядаєте.|Zapisuje kartę, którą oglądasz.
Select all|Вибрати все|Zaznacz wszystko
Checked {0}|Перевірено {0}|Sprawdzono {0}
Check new links|Перевірити нові посилання|Sprawdź nowe linki
Check all links|Перевірити всі посилання|Sprawdź wszystkie linki
No snapshots of this page yet.|Знімків цієї сторінки ще немає.|Brak migawek tej strony.
No snapshots yet. Use Page snapshots in a bookmark’s menu to save one.|Знімків ще немає. Скористайтеся пунктом «Знімки сторінок» в меню закладки, щоб зберегти знімок.|Brak migawek. Użyj „Migawki stron” w menu zakładki, aby ją zapisać.
The page took too long to answer. It may be slow rather than gone, so check it again later.|Сторінка надто довго не відповідала. Можливо, вона повільна, а не зникла, тож перевірте її пізніше.|Strona zbyt długo nie odpowiadała. Może być wolna, a nie usunięta, więc sprawdź ją później.
{0} h ago|{0} год тому|{0} godz. temu
Drag a tile onto another to swap them. Hover a tile to unpin or resize it.|Перетягніть плитку на іншу, щоб поміняти їх місцями. Наведіть на плитку, щоб відкріпити її або змінити розмір.|Przeciągnij kafelek na inny, aby zamienić je miejscami. Najedź na kafelek, aby go odpiąć lub zmienić rozmiar.
Type an emoji|Введіть емодзі|Wpisz emoji
Drag tiles to any cell. Right-click a tile to change its size or icon.|Перетягуйте плитки в будь-яку клітинку. Клацніть плитку правою кнопкою, щоб змінити її розмір або значок.|Przeciągaj kafelki do dowolnej komórki. Kliknij kafelek prawym przyciskiem, aby zmienić jego rozmiar lub ikonę.
Open link|Відкрити посилання|Otwórz link
{0} tabs · {1} open|Вкладок: {0} · відкрито: {1}|Karty: {0} · otwarte: {1}
Set a deadline first|Спершу вкажіть дедлайн|Najpierw ustaw termin
Create project|Створити проєкт|Utwórz projekt
No project “{0}” yet.|Проєкту «{0}» ще немає.|Projektu „{0}” jeszcze nie ma.
No habits match.|Немає відповідних звичок.|Brak pasujących nawyków.
% done|% виконано|% zrobione
{0} wk|{0} тиж.|{0} tyg.
{0} mo|{0} міс.|{0} mies.
{0}% done|{0}% виконано|{0}% zrobione
Weekdays|Будні|Dni robocze
Weekends|Вихідні|Weekendy
Each tick completes the next step.|Кожна відмітка завершує наступний крок.|Każde odhaczenie kończy kolejny krok.
Give the habit a name.|Дайте звичці назву.|Nadaj nawykowi nazwę.
Days shown|Показано днів|Pokazane dni
View|Вигляд звичок|Widok
Shade {0} of {1}|Відтінок {0} з {1}|Odcień {0} z {1}
Click a square to mark it; right-click or press S to skip it.|Клацніть квадратик, щоб відмітити день; клацніть правою кнопкою або натисніть S, щоб пропустити.|Kliknij kwadrat, aby oznaczyć dzień; kliknij prawym przyciskiem lub naciśnij S, aby go pominąć.
Dictate a task or habit|Надиктувати завдання або звичку|Podyktuj zadanie lub nawyk
{0} of {1} this month|{0} із {1} цього місяця|{0} z {1} w tym miesiącu
More for {0}|Більше для {0}|Więcej dla {0}
Show the past week to tick earlier days|Показувати минулий тиждень, щоб відмічати попередні дні|Pokazuj miniony tydzień, aby odhaczać wcześniejsze dni
Show days before the habit began|Показувати дні до початку звички|Pokazuj dni przed rozpoczęciem nawyku
Stats beside a short grid|Числа поруч із короткою сіткою|Liczby obok krótkiej siatki
Sort|Сортування|Sortowanie
Filter|Фільтр|Filtr
Icon|Піктограма|Ikona
No habits yet|Ще немає звичок|Brak nawyków
Add something you want to do regularly, and tick it off day by day.|Додайте те, що хочете робити регулярно, і відмічайте день за днем.|Dodaj coś, co chcesz robić regularnie, i odhaczaj to dzień po dniu.
Search habits|Пошук звичок|Szukaj nawyków
Health|Здоров’я|Zdrowie
Fitness|Спорт|Fitness
Study|Навчання|Nauka
Mindfulness|Усвідомленість|Uważność
Finance|Фінанси|Finanse
Expected|Очікується|Oczekiwane
This week is already done|Цей тиждень уже виконано|Ten tydzień jest już zaliczony
This month is already done|Цей місяць уже виконано|Ten miesiąc jest już zaliczony
{0} of {1} · by {2}|{0} із {1} · до {2}|{0} z {1} · do {2}
{0} of {1} · again from {2}|{0} із {1} · знову з {2}|{0} z {1} · znowu od {2}
{0}× a week, weeks start on {1}|{0}× на тиждень, тиждень починається з: {1}|{0}× w tygodniu, tydzień zaczyna się w: {1}
Each week starts on|Тиждень починається з|Tydzień zaczyna się w
This week: {0} – {1}. Do it {2}× by then; the next week starts {3}.|Цей тиждень: {0} – {1}. Виконайте {2}× до цього дня — і наступний цикл почнеться з {3}.|Ten tydzień: {0} – {1}. Zrób to {2}× do tego dnia, a kolejny cykl zacznie się {3}.
Cards|Картки|Karty
Cards in the habit’s colour|Картки в кольорі звички|Karty w kolorze nawyku
Done on a day off the schedule|Виконано поза розкладом|Zrobione poza harmonogramem
Not a day of the schedule|Не за розкладом|Poza harmonogramem
Start here|З чого почати|Zacznij tutaj
Hundreds of tabs, without keeping them open|Сотні вкладок, які не треба тримати відкритими|Setki kart bez trzymania ich otwartych
Side Buddy keeps every project as a tree of folders in the side panel. A page you are not using right now is closed in Chrome and stays in the tree as a saved link. One click opens it again, in the same folder.|Side Buddy тримає кожен проєкт як дерево тек у бічній панелі. Сторінка, яка зараз не потрібна, закрита в Chrome і лишається в дереві як збережене посилання. Один клік відкриває її знову, у тій самій теці.|Side Buddy trzyma każdy projekt jako drzewo folderów w panelu bocznym. Strona, której teraz nie używasz, jest zamknięta w Chrome i zostaje w drzewie jako zapisany link. Jedno kliknięcie otwiera ją ponownie, w tym samym folderze.
Without it: 280 tabs open|Без нього: 280 відкритих вкладок|Bez niego: 280 otwartych kart
With it: 23 open, the rest saved in folders|З ним: 23 відкриті, решта збережена в теках|Z nim: 23 otwarte, reszta zapisana w folderach
Client project|Проєкт клієнта|Projekt klienta
Research|Дослідження|Badania
Development|Розробка|Programowanie
Chrome stays fast: only the tabs you work with are open.|Chrome лишається швидким: відкриті тільки вкладки, з якими ви працюєте.|Chrome pozostaje szybki: otwarte są tylko karty, z którymi pracujesz.
Nothing is lost: a saved link stays until you remove it.|Нічого не губиться: збережене посилання лишається, доки ви його не видалите.|Nic nie ginie: zapisany link zostaje, dopóki go nie usuniesz.
Everything is stored in this browser. No account is needed.|Усе зберігається в цьому браузері. Акаунт не потрібен.|Wszystko jest przechowywane w tej przeglądarce. Konto nie jest potrzebne.
Folders inside folders|Теки в теках|Foldery w folderach
A Chrome tab group has one level: a group cannot hold another group. Here a folder holds tabs and other folders, as deep as the project needs.|Група вкладок Chrome має один рівень: у групу не можна покласти іншу групу. Тут тека містить вкладки й інші теки — так глибоко, як потрібно проєкту.|Grupa kart w Chrome ma jeden poziom: w grupie nie można umieścić innej grupy. Tutaj folder zawiera karty i inne foldery, tak głęboko, jak wymaga projekt.
Chrome: one level|Chrome: один рівень|Chrome: jeden poziom
No group inside a group|Групу в групу не покласти|Nie ma grupy w grupie
Side Buddy: any depth|Side Buddy: будь-яка глибина|Side Buddy: dowolna głębokość
Work|Робота|Praca
Feature comparison|Порівняння функцій|Porównanie funkcji
Pricing page|Сторінка цін|Cennik
A workspace is a separate tree for a big area, such as Work or Personal.|Простір — це окреме дерево для великої сфери, наприклад «Робота» чи «Особисте».|Obszar to osobne drzewo dla dużej dziedziny, na przykład „Praca” lub „Prywatne”.
A folder is a project or a topic. Folders go into folders.|Тека — це проєкт або тема. Теки можна класти в теки.|Folder to projekt lub temat. Foldery można wkładać do folderów.
Tabs and saved links live inside folders.|Вкладки й збережені посилання лежать у теках.|Karty i zapisane linki leżą w folderach.
Open tab or saved link|Відкрита вкладка чи збережене посилання|Otwarta karta czy zapisany link
Every row of the tree is one of two things: a tab that is open in Chrome now, or a link that is saved here and closed in Chrome.|Кожен рядок дерева — одне з двох: вкладка, яка зараз відкрита в Chrome, або посилання, яке збережене тут і закрите в Chrome.|Każdy wiersz drzewa to jedna z dwóch rzeczy: karta otwarta teraz w Chrome albo link zapisany tutaj i zamknięty w Chrome.
Click to open again|Клік — відкрити знову|Kliknij, aby otworzyć ponownie
Bright row with a dot: the tab is open. Click it to switch to that tab.|Яскравий рядок із крапкою: вкладка відкрита. Клацніть, щоб перейти до неї.|Jasny wiersz z kropką: karta jest otwarta. Kliknij, aby do niej przejść.
Dimmed row: a saved link, closed in Chrome. Click it to open the page again.|Приглушений рядок: збережене посилання, закрите в Chrome. Клацніть, щоб знову відкрити сторінку.|Przygaszony wiersz: zapisany link, zamknięty w Chrome. Kliknij, aby ponownie otworzyć stronę.
Save & close turns an open tab into a saved link. In a new workspace, a tab you close in Chrome stays here as a saved link too.|«Зберегти й закрити» перетворює відкриту вкладку на збережене посилання. У новому просторі вкладка, яку ви закрили в Chrome, теж лишається тут як збережене посилання.|„Zapisz i zamknij” zamienia otwartą kartę w zapisany link. W nowym obszarze karta zamknięta w Chrome też zostaje tutaj jako zapisany link.
One panel, four views|Одна панель, чотири вкладки|Jeden panel, cztery widoki
The menu bar switches between the views and holds the tools that work everywhere.|Панель меню перемикає вкладки розширення й містить інструменти, які працюють усюди.|Pasek menu przełącza widoki i zawiera narzędzia, które działają wszędzie.
Tabs: your tree of folders, open tabs and saved links.|Вкладки: ваше дерево тек, відкритих вкладок і збережених посилань.|Karty: Twoje drzewo folderów, otwartych kart i zapisanych linków.
Bookmarks: your Chrome bookmarks, with tools to clean them up.|Закладки: ваші закладки Chrome з інструментами для наведення ладу.|Zakładki: Twoje zakładki Chrome z narzędziami do porządków.
Tracker: where your time in the browser went. Off until you turn it on.|Облік: куди пішов ваш час у браузері. Вимкнено, доки ви його не ввімкнете.|Rejestr: na co poszedł Twój czas w przeglądarce. Wyłączony, dopóki go nie włączysz.
Tasks: to-dos and habits. Turn it on in Settings → Behaviour.|Завдання: справи та звички. Вмикається в Налаштуваннях → Поведінка.|Zadania: sprawy do zrobienia i nawyki. Włącz w Ustawieniach → Zachowanie.
Auto group: sorts tabs into folders by rules or with AI.|Автогрупування: розкладає вкладки по теках за правилами або за допомогою ШІ.|Autogrupowanie: rozkłada karty do folderów według reguł lub z pomocą AI.
Search everything. Alt+Shift+K opens it on any page.|Пошук усюди. Alt+Shift+K відкриває його на будь-якій сторінці.|Szukaj wszędzie. Alt+Shift+K otwiera wyszukiwanie na dowolnej stronie.
Light or dark theme, and Settings.|Світла або темна тема та Налаштування.|Jasny lub ciemny motyw oraz Ustawienia.
Every view has a ? button at the top. It opens the guide for that view.|У кожній вкладці вгорі є кнопка «?». Вона відкриває довідник саме для цієї вкладки.|Każdy widok ma u góry przycisk „?”. Otwiera on przewodnik po tym widoku.
The top of the panel|Верх панелі|Góra panelu
The top rows show where you are and how much is open.|Верхні рядки показують, де ви зараз і скільки всього відкрито.|Górne wiersze pokazują, gdzie jesteś i ile jest otwarte.
Workspace: switch between separate trees, such as Work and Personal.|Простір: перемикання між окремими деревами, наприклад «Робота» й «Особисте».|Obszar: przełączanie między osobnymi drzewami, na przykład „Praca” i „Prywatne”.
Workspace settings: name, colour, and what happens when a tab closes.|Налаштування простору: назва, колір і що робити, коли вкладка закривається.|Ustawienia obszaru: nazwa, kolor i co się dzieje, gdy karta się zamyka.
Windows: every Chrome window with its tab count. Click one to go to it.|Вікна: усі вікна Chrome з кількістю вкладок. Клацніть вікно, щоб перейти до нього.|Okna: wszystkie okna Chrome z liczbą kart. Kliknij okno, aby do niego przejść.
New workspace.|Новий простір.|Nowy obszar.
How many tabs are open and how many links are saved in this workspace.|Скільки вкладок відкрито й скільки посилань збережено в цьому просторі.|Ile kart jest otwartych i ile linków zapisanych w tym obszarze.
Recent folders: jump back to a folder you used lately.|Недавні теки: швидкий перехід до теки, з якою ви нещодавно працювали.|Ostatnie foldery: szybki powrót do folderu, którego ostatnio używałeś.
Sites you open every day sit at the top as tiles. A pin keeps its place even when its tab is closed.|Сайти, які ви відкриваєте щодня, стоять угорі плитками. Закріплена плитка лишається на місці, навіть коли її вкладка закрита.|Strony, które otwierasz codziennie, stoją u góry jako kafelki. Przypięty kafelek zostaje na miejscu nawet wtedy, gdy jego karta jest zamknięta.
Click a tile to switch to the site, or to open it if it is closed.|Клацніть плитку, щоб перейти на сайт або відкрити його, якщо він закритий.|Kliknij kafelek, aby przejść do strony lub otworzyć ją, jeśli jest zamknięta.
A dimmed tile is a pin whose tab is closed.|Приглушена плитка — закріплений сайт, вкладка якого закрита.|Przygaszony kafelek to przypięta strona, której karta jest zamknięta.
A pinned folder: the tile opens the folder’s tabs right in the grid.|Закріплена тека: плитка відкриває вкладки теки просто в сітці.|Przypięty folder: kafelek otwiera karty folderu bezpośrednio w siatce.
To pin something, right-click a tab or a folder and choose Pin.|Щоб закріпити, клацніть вкладку або теку правою кнопкою й виберіть «Закріпити».|Aby coś przypiąć, kliknij kartę lub folder prawym przyciskiem i wybierz „Przypnij”.
Drag tiles to rearrange them. Right-click a tile to change its size or icon.|Перетягуйте плитки, щоб змінити порядок. Права кнопка на плитці змінює її розмір або значок.|Przeciągaj kafelki, aby zmienić ich kolejność. Prawy przycisk na kafelku zmienia jego rozmiar lub ikonę.
The tree|Дерево|Drzewo
Below the pins is the tree of the workspace: folders, open tabs and saved links.|Під закріпленими — дерево простору: теки, відкриті вкладки й збережені посилання.|Pod przypiętymi jest drzewo obszaru: foldery, otwarte karty i zapisane linki.
Meeting notes|Нотатки зустрічі|Notatki ze spotkania
In progress|У роботі|W toku
Folder. The arrow folds it; the number shows how many tabs are inside.|Тека. Стрілка згортає її; число показує, скільки вкладок усередині.|Folder. Strzałka go zwija; liczba pokazuje, ile kart jest w środku.
Open tab: bright, with a dot. The tab Chrome is showing now is highlighted.|Відкрита вкладка: яскрава, з крапкою. Вкладку, яку зараз показує Chrome, підсвічено.|Otwarta karta: jasna, z kropką. Karta, którą Chrome teraz pokazuje, jest podświetlona.
Saved link: dimmed. Click it to open the page.|Збережене посилання: приглушене. Клацніть, щоб відкрити сторінку.|Zapisany link: przygaszony. Kliknij, aby otworzyć stronę.
A status, a note icon or a star tells you more about an item.|Статус, значок нотатки чи зірочка розповідають про елемент більше.|Status, ikona notatki lub gwiazdka mówią więcej o elemencie.
Drag a row to reorder it or to drop it into a folder.|Перетягніть рядок, щоб змінити порядок або покласти його в теку.|Przeciągnij wiersz, aby zmienić kolejność lub upuścić go do folderu.
New tabs you open in Chrome appear in the tree on their own.|Нові вкладки, які ви відкриваєте в Chrome, з’являються в дереві самі.|Nowe karty otwierane w Chrome same pojawiają się w drzewie.
Buttons on a row|Кнопки в рядку|Przyciski w wierszu
Point at a row and its buttons appear on the right. Which ones depends on the row.|Наведіть курсор на рядок — праворуч з’являться кнопки. Які саме, залежить від рядка.|Najedź na wiersz, a po prawej pojawią się przyciski. Jakie, zależy od wiersza.
On an open tab, Save & close keeps the link here and closes the tab in Chrome. Hold the button for 1.5 seconds to close without saving.|На відкритій вкладці «Зберегти й закрити» лишає посилання тут і закриває вкладку в Chrome. Утримуйте кнопку 1,5 секунди, щоб закрити без збереження.|Na otwartej karcie „Zapisz i zamknij” zostawia link tutaj i zamyka kartę w Chrome. Przytrzymaj przycisk 1,5 sekundy, aby zamknąć bez zapisywania.
On a saved link, ✕ removes it from the tree.|На збереженому посиланні ✕ видаляє його з дерева.|Na zapisanym linku ✕ usuwa go z drzewa.
On a folder, one button saves and closes all its open tabs, or opens all its saved links.|На теці одна кнопка зберігає й закриває всі її відкриті вкладки або відкриває всі збережені посилання.|Na folderze jeden przycisk zapisuje i zamyka wszystkie jego otwarte karty albo otwiera wszystkie zapisane linki.
⋯ opens the menu: pin, sleep, notes, status, move, rules and more. A right-click opens the same menu.|⋯ відкриває меню: закріпити, приспати, нотатки, статус, перемістити, правила тощо. Права кнопка миші відкриває те саме меню.|⋯ otwiera menu: przypnij, uśpij, notatki, status, przenieś, reguły i więcej. Prawy przycisk myszy otwiera to samo menu.
Add, move, select|Додати, перемістити, вибрати|Dodaj, przenieś, zaznacz
New things start at the bottom of the tree. Several rows can be handled at once.|Нове створюється внизу дерева. З кількома рядками можна працювати одночасно.|Nowe rzeczy powstają na dole drzewa. Kilka wierszy można obsłużyć naraz.
New tab opens a tab in this workspace.|«Нова вкладка» відкриває вкладку в цьому просторі.|„Nowa karta” otwiera kartę w tym obszarze.
New folder adds a folder to the workspace. For a folder inside a folder, open the folder’s menu and choose New folder inside.|«Нова тека» додає теку в простір. Щоб створити теку в теці, відкрийте меню теки й виберіть «Нова тека всередині».|„Nowy folder” dodaje folder do obszaru. Aby utworzyć folder w folderze, otwórz menu folderu i wybierz „Nowy folder w środku”.
Ctrl-click or Shift-click rows to select several. Then move them, open them or save and close them together.|Клацайте рядки з Ctrl або Shift, щоб вибрати кілька. Потім перемістіть, відкрийте або збережіть і закрийте їх разом.|Klikaj wiersze z Ctrl lub Shift, aby zaznaczyć kilka. Potem przenieś je, otwórz albo zapisz i zamknij razem.
Right-click an empty place to add a saved link by typing its address.|Клацніть порожнє місце правою кнопкою, щоб додати збережене посилання, ввівши адресу.|Kliknij puste miejsce prawym przyciskiem, aby dodać zapisany link, wpisując adres.
One search for tabs, saved links, folders, workspaces and bookmarks.|Один пошук для вкладок, збережених посилань, тек, просторів і закладок.|Jedno wyszukiwanie dla kart, zapisanych linków, folderów, obszarów i zakładek.
Type a few letters. Names, addresses and notes are searched, and typos are forgiven.|Введіть кілька літер. Пошук іде за назвами, адресами й нотатками та пробачає одруківки.|Wpisz kilka liter. Przeszukiwane są nazwy, adresy i notatki, a literówki są wybaczane.
Each result says what it is: an open tab, a saved link, a folder or a bookmark.|Кожен результат підписано: відкрита вкладка, збережене посилання, тека чи закладка.|Każdy wynik mówi, czym jest: otwartą kartą, zapisanym linkiem, folderem lub zakładką.
↑ and ↓ move, Enter opens, Esc closes.|↑ і ↓ — переміщення, Enter відкриває, Esc закриває.|↑ i ↓ przesuwają, Enter otwiera, Esc zamyka.
Alt+Shift+K opens search on top of any page, even when the panel is closed.|Alt+Shift+K відкриває пошук поверх будь-якої сторінки, навіть коли панель закрита.|Alt+Shift+K otwiera wyszukiwanie nad dowolną stroną, nawet gdy panel jest zamknięty.
Ask AI searches by meaning and needs a Gemini key.|«Запитати ШІ» шукає за змістом і потребує ключа Gemini.|„Zapytaj AI” szuka według znaczenia i wymaga klucza Gemini.
Let it tidy up for you|Нехай порядок наводиться сам|Niech porządkuje się samo
A few helpers keep the tree in order without daily work.|Кілька помічників тримають дерево в порядку без щоденної ручної роботи.|Kilku pomocników utrzymuje porządek w drzewie bez codziennej pracy.
Rules: a folder can claim a site, so new tabs from github.com go straight to Development. Set them in the folder’s menu, under Automatic routing.|Правила: тека може «забрати» сайт, і нові вкладки з github.com одразу потраплятимуть у «Розробку». Налаштовуються в меню теки, розділ «Автосортування».|Reguły: folder może „przejąć” witrynę, więc nowe karty z github.com trafiają prosto do „Programowania”. Ustawisz je w menu folderu, w sekcji „Automatyczne przenoszenie”.
Auto group, in the menu bar, applies all rules at once or asks AI to suggest folders. You review before anything moves.|«Автогрупування» на панелі меню застосовує всі правила разом або просить ШІ запропонувати теки. Ви все переглядаєте, перш ніж щось переміститься.|„Autogrupowanie” na pasku menu stosuje wszystkie reguły naraz albo prosi AI o propozycję folderów. Przeglądasz wszystko, zanim cokolwiek się przeniesie.
Sleep unloads a tab to free memory; it wakes when you open it. Settings can do it for tabs left unused.|«Приспати» вивантажує вкладку, щоб звільнити пам’ять; вона прокидається, коли ви її відкриваєте. У налаштуваннях це можна ввімкнути для вкладок, якими давно не користувалися.|„Uśpij” zwalnia pamięć zajmowaną przez kartę; karta budzi się, gdy ją otworzysz. W ustawieniach można to włączyć dla nieużywanych kart.
Archive puts a finished folder away at the bottom of the tree, without deleting it.|Архів прибирає завершену теку вниз дерева, не видаляючи її.|Archiwum odkłada ukończony folder na dół drzewa, bez usuwania go.
Nothing gets lost|Нічого не губиться|Nic nie ginie
Mistakes are cheap here: almost everything can be brought back.|Помилки тут не страшні: майже все можна повернути.|Pomyłki nic tu nie kosztują: prawie wszystko można przywrócić.
Undo: press Ctrl+Z, or the Undo button that shows after a move or a removal.|Скасування: натисніть Ctrl+Z або кнопку «Скасувати», яка з’являється після переміщення чи видалення.|Cofanie: naciśnij Ctrl+Z albo przycisk „Cofnij”, który pojawia się po przeniesieniu lub usunięciu.
Recently removed keeps deleted items for 30 days.|«Нещодавно видалені» зберігають видалене 30 днів.|„Ostatnio usunięte” przechowuje usunięte elementy przez 30 dni.
Snapshots: the whole tree is copied every 15 minutes when something changed. The last 8 copies are kept.|Знімки: усе дерево копіюється кожні 15 хвилин, якщо щось змінилося. Зберігаються останні 8 копій.|Migawki: całe drzewo jest kopiowane co 15 minut, jeśli coś się zmieniło. Zachowywanych jest 8 ostatnich kopii.
Full backup: one file with everything. Make one before moving to another computer.|Повна резервна копія: один файл з усім. Зробіть її перед переходом на інший комп’ютер.|Pełna kopia zapasowa: jeden plik ze wszystkim. Zrób ją przed przejściem na inny komputer.
All of this is in Settings → Data.|Усе це — в Налаштуваннях → Дані.|Wszystko to jest w Ustawieniach → Dane.
Your Chrome bookmarks, in the panel|Ваші закладки Chrome — у панелі|Twoje zakładki Chrome w panelu
This view works with your real Chrome bookmarks: what you change here changes in Chrome, and the other way round. The first time, press Enable bookmarks and allow access.|Ця вкладка працює зі справжніми закладками Chrome: що зміните тут, зміниться і в Chrome, і навпаки. Першого разу натисніть «Увімкнути закладки» й надайте доступ.|Ten widok działa na prawdziwych zakładkach Chrome: co zmienisz tutaj, zmieni się w Chrome i odwrotnie. Za pierwszym razem naciśnij „Włącz zakładki” i zezwól na dostęp.
Bookmarks: the whole tree of your bookmarks.|Закладки: усе дерево ваших закладок.|Zakładki: całe drzewo Twoich zakładek.
Save page: bookmark the page you are on, into the right folder.|Зберегти сторінку: додати поточну сторінку в закладки, одразу в потрібну теку.|Zapisz stronę: dodaj bieżącą stronę do zakładek, od razu do właściwego folderu.
Duplicates: bookmarks saved more than once.|Дублікати: закладки, збережені більше одного разу.|Duplikaty: zakładki zapisane więcej niż raz.
Site check: links that no longer work.|Перевірка сайтів: посилання, які більше не працюють.|Sprawdzanie stron: linki, które już nie działają.
Filing history: what was filed automatically, with Undo.|Історія переміщень: що було розкладено автоматично, з можливістю скасувати.|Historia porządkowania: co zostało uporządkowane automatycznie, z możliwością cofnięcia.
Open the bookmarks in a full tab when you need more room.|Відкрийте закладки в окремій вкладці браузера, коли потрібно більше місця.|Otwórz zakładki w pełnej karcie, gdy potrzebujesz więcej miejsca.
The bookmark tree|Дерево закладок|Drzewo zakładek
Browse, rename and move bookmarks without opening Chrome’s bookmark manager.|Переглядайте, перейменовуйте й переміщуйте закладки, не відкриваючи менеджер закладок Chrome.|Przeglądaj, zmieniaj nazwy i przenoś zakładki bez otwierania menedżera zakładek Chrome.
Read later|Прочитати пізніше|Do przeczytania
Filter: type to narrow the tree.|Фільтр: введіть текст, щоб звузити дерево.|Filtr: wpisz tekst, aby zawęzić drzewo.
New folder and new bookmark.|Нова тека й нова закладка.|Nowy folder i nowa zakładka.
Select several bookmarks, then move or delete them together.|Виберіть кілька закладок, а потім перемістіть або видаліть їх разом.|Zaznacz kilka zakładek, a potem przenieś je lub usuń razem.
AI sort suggests better folders. You review every move. It needs a Gemini key.|ШІ-сортування пропонує кращі теки. Ви переглядаєте кожне переміщення. Потрібен ключ Gemini.|Sortowanie AI proponuje lepsze foldery. Przeglądasz każde przeniesienie. Wymaga klucza Gemini.
On a row: save the current page into this folder, or open the menu to rename, sort A–Z or open everything inside.|У рядку: збережіть поточну сторінку в цю теку або відкрийте меню, щоб перейменувати, відсортувати за алфавітом чи відкрити все, що всередині.|W wierszu: zapisz bieżącą stronę w tym folderze albo otwórz menu, aby zmienić nazwę, posortować A–Z lub otworzyć wszystko w środku.
Drag bookmarks and folders to move them.|Перетягуйте закладки й теки, щоб перемістити їх.|Przeciągaj zakładki i foldery, aby je przenosić.
Click a bookmark to open it. If the page is already open, you go to that tab.|Клацніть закладку, щоб відкрити її. Якщо сторінка вже відкрита, ви перейдете до тієї вкладки.|Kliknij zakładkę, aby ją otworzyć. Jeśli strona jest już otwarta, przejdziesz do tej karty.
Bookmarks the tab you are looking at and proposes a folder for it.|Додає в закладки вкладку, яку ви зараз переглядаєте, і пропонує для неї теку.|Dodaje do zakładek kartę, którą właśnie oglądasz, i proponuje dla niej folder.
The title of the page, ready to edit.|Назва сторінки, яку можна одразу виправити.|Tytuł strony, gotowy do edycji.
The suggested folder: the one that already holds your other links from this site.|Запропонована тека: та, де вже лежать інші ваші посилання з цього сайту.|Proponowany folder: ten, w którym są już inne Twoje linki z tej witryny.
Save. If the page is already bookmarked, you see where it is and can move or remove it.|Зберегти. Якщо сторінка вже є в закладках, ви побачите, де саме, і зможете перемістити або видалити її.|Zapisz. Jeśli strona jest już w zakładkach, zobaczysz gdzie i możesz ją przenieść lub usunąć.
Finds bookmarks saved more than once, so you keep one copy.|Знаходить закладки, збережені кілька разів, щоб ви лишили одну копію.|Znajduje zakładki zapisane kilka razy, abyś zostawił jedną kopię.
Exact: the same page. Similar: the same address with other parameters. Same site: many links from one website.|Точні: та сама сторінка. Схожі: та сама адреса з іншими параметрами. Той самий сайт: багато посилань з одного сайту.|Dokładne: ta sama strona. Podobne: ten sam adres z innymi parametrami. Ta sama witryna: wiele linków z jednej witryny.
In each group, choose the copy to keep.|У кожній групі виберіть копію, яку лишити.|W każdej grupie wybierz kopię do zachowania.
Keep the oldest copies cleans all exact copies in one go. You can undo right after.|«Залишити найстаріші копії» прибирає всі точні копії за один раз. Одразу після цього дію можна скасувати.|„Zostaw najstarsze kopie” usuwa wszystkie dokładne kopie za jednym razem. Zaraz potem możesz to cofnąć.
Opens every bookmark quietly in the background and shows which links are dead.|Тихо відкриває кожну закладку у фоні й показує, які посилання не працюють.|Po cichu otwiera każdą zakładkę w tle i pokazuje, które linki są martwe.
Alive: the page loads. Nothing to do.|Працює: сторінка завантажується. Нічого робити не треба.|Działa: strona się wczytuje. Nic nie trzeba robić.
Page changed: the site works, but this page moved or is gone.|Сторінка змінилася: сайт працює, але цю сторінку перенесли або видалили.|Strona zmieniona: witryna działa, ale ta strona została przeniesiona lub usunięta.
Site down: the whole site does not answer. The bookmark is safe to delete.|Сайт недоступний: увесь сайт не відповідає. Закладку можна сміливо видаляти.|Witryna nie działa: cała witryna nie odpowiada. Zakładkę można bezpiecznie usunąć.
Nothing is deleted automatically. Mark as fine keeps a link that was reported by mistake.|Автоматично нічого не видаляється. «Позначити як справну» лишає посилання, яке потрапило в список помилково.|Nic nie jest usuwane automatycznie. „Oznacz jako sprawną” zachowuje link zgłoszony przez pomyłkę.
Automatic filing and page snapshots|Автоматичне впорядкування і знімки сторінок|Automatyczne porządkowanie i migawki stron
Two extras for people who save a lot.|Дві додаткові можливості для тих, хто зберігає багато.|Dwa dodatki dla tych, którzy dużo zapisują.
Automatic filing: press the star in Chrome and the new bookmark moves to the folder where it belongs. It is off by default; turn it on in Settings → Bookmarks.|Автоматичне впорядкування: натисніть зірочку в Chrome — і нова закладка переїде в теку, де їй місце. Типово вимкнено; вмикається в Налаштуваннях → Закладки.|Automatyczne porządkowanie: naciśnij gwiazdkę w Chrome, a nowa zakładka trafi do folderu, w którym jest jej miejsce. Domyślnie wyłączone; włącz w Ustawieniach → Zakładki.
Filing history lists every such move, each with Undo.|Історія переміщень показує кожне таке переміщення, і кожне можна скасувати.|Historia porządkowania pokazuje każde takie przeniesienie, a każde można cofnąć.
Page snapshots keep a copy of a page on this device: an HTML archive, a full-page screenshot or a PDF. Find them in a bookmark’s menu.|Знімки сторінок зберігають копію сторінки на цьому пристрої: HTML-архів, знімок усієї сторінки або PDF. Шукайте їх у меню закладки.|Migawki stron przechowują kopię strony na tym urządzeniu: archiwum HTML, zrzut całej strony lub PDF. Znajdziesz je w menu zakładki.
Where the day went|Куди подівся день|Na co poszedł dzień
The tracker measures how long each site was in front of you. It is off until you turn it on, and the record stays in this browser.|Облік вимірює, скільки часу кожен сайт був у вас перед очима. Він вимкнений, доки ви його не ввімкнете, а записи лишаються в цьому браузері.|Rejestr mierzy, jak długo każda witryna była przed Twoimi oczami. Jest wyłączony, dopóki go nie włączysz, a zapis zostaje w tej przeglądarce.
Pick a day with the arrows or the date.|Виберіть день стрілками або датою.|Wybierz dzień strzałkami lub datą.
The recording status, with a button to pause and resume.|Стан запису з кнопкою паузи й відновлення.|Stan nagrywania z przyciskiem wstrzymania i wznowienia.
The total active time of the day.|Загальний активний час за день.|Łączny aktywny czas w ciągu dnia.
The menu bar shows today’s time while you work.|Панель меню показує час за сьогодні, поки ви працюєте.|Pasek menu pokazuje dzisiejszy czas w trakcie pracy.
Only the active tab of the focused window counts. Idle time, incognito windows and other apps are left out.|Рахується тільки активна вкладка вікна у фокусі. Простій, вікна інкогніто й інші програми не враховуються.|Liczy się tylko aktywna karta w oknie, które ma fokus. Bezczynność, okna incognito i inne aplikacje są pomijane.
Three ways to read a day|Три способи переглянути день|Trzy sposoby przeglądania dnia
The same record, shown three ways. Switch at the top of the view.|Той самий запис, показаний трьома способами. Перемикайте вгорі розділу.|Ten sam zapis pokazany na trzy sposoby. Przełączaj u góry widoku.
Links: time per site, grouped by your rules, by folder, or link by link.|Посилання: час по сайтах, згрупований за вашими правилами, за теками або по кожному посиланню окремо.|Linki: czas według witryn, pogrupowany według Twoich reguł, folderów lub link po linku.
Map: which site led to which, with a replay of the day.|Карта: з якого сайту ви переходили на який, з відтворенням дня.|Mapa: z której witryny przechodziłeś do której, z odtworzeniem dnia.
Timeline: every visit in order, with its start and end time. Compact joins repeated visits.|Хронологія: кожне відвідування по порядку, з часом початку й кінця. «Компактно» об’єднує повторні.|Oś czasu: każda wizyta po kolei, z godziną rozpoczęcia i końca. „Kompaktowo” łączy powtórne.
Time per project|Час за проєктами|Czas według projektów
Time is credited to the folder each tab sits in, so your tree doubles as a list of projects.|Час зараховується теці, у якій лежить вкладка, тож ваше дерево водночас є списком проєктів.|Czas jest przypisywany folderowi, w którym leży karta, więc Twoje drzewo jest zarazem listą projektów.
Automatic: every tab counts toward its own folder.|Автоматично: кожна вкладка рахується у свою теку.|Automatycznie: każda karta liczy się do własnego folderu.
Or pick one folder: everything counts toward it until you switch back. Handy when one job uses tabs from many folders.|Або виберіть одну теку: весь час ітиме в неї, доки ви не перемкнете назад. Зручно, коли для однієї справи потрібні вкладки з різних тек.|Albo wybierz jeden folder: wszystko liczy się do niego, dopóki nie przełączysz z powrotem. Przydatne, gdy jedno zadanie korzysta z kart z wielu folderów.
Rules for time|Правила для часу|Reguły dla czasu
Rules give your time names of your own, such as Deep work or Meetings.|Правила дають вашому часу власні назви, наприклад «Глибока робота» чи «Зустрічі».|Reguły nadają Twojemu czasowi własne nazwy, na przykład „Głęboka praca” lub „Spotkania”.
Meetings|Зустрічі|Spotkania
A rule has a name and a match: a domain, or a piece of text in the address.|Правило має назву й умову: домен або фрагмент тексту в адресі.|Reguła ma nazwę i warunek: domenę lub fragment tekstu w adresie.
The first rule that matches wins, so the order matters.|Спрацьовує перше правило, яке підійшло, тому порядок важливий.|Wygrywa pierwsza pasująca reguła, więc kolejność ma znaczenie.
Rules live in Options and label past days too. See the result in Links → Group by → My rules.|Правила лежать у «Параметрах» і позначають також минулі дні. Результат дивіться в «Посилання» → «Групування» → «Мої правила».|Reguły są w „Opcjach” i oznaczają też minione dni. Wynik zobaczysz w „Linki” → „Grupowanie” → „Moje reguły”.
Privacy and the day recap|Приватність і підсумок дня|Prywatność i podsumowanie dnia
You decide how much is recorded. The settings are behind the sliders button.|Ви вирішуєте, скільки записувати. Налаштування — за кнопкою з повзунками.|Ty decydujesz, ile jest zapisywane. Ustawienia są pod przyciskiem z suwakami.
Address detail: record only the domain, the address without its query, or the full address.|Деталізація адреси: записувати лише домен, адресу без параметрів запиту або повну адресу.|Szczegółowość adresu: zapisuj tylko domenę, adres bez parametrów zapytania albo pełny adres.
Keep the record for 7, 30 or 90 days, or until you delete it.|Зберігайте записи 7, 30 чи 90 днів або доки самі їх не видалите.|Przechowuj zapis przez 7, 30 lub 90 dni albo do czasu, gdy go usuniesz.
Excluded domains are never recorded.|Виключені домени ніколи не записуються.|Wykluczone domeny nigdy nie są zapisywane.
Day recap: Gemini writes a short summary of the day. You see what is sent before it goes. It needs a Gemini key.|Підсумок дня: Gemini пише короткий підсумок дня. Перед надсиланням ви бачите, що саме буде надіслано. Потрібен ключ Gemini.|Podsumowanie dnia: Gemini pisze krótkie podsumowanie dnia. Przed wysłaniem widzisz, co zostanie wysłane. Wymaga klucza Gemini.
A day can also be exported as a file or copied as text.|День також можна експортувати файлом або скопіювати як текст.|Dzień można też wyeksportować do pliku lub skopiować jako tekst.
A small to-do list that lives next to your projects. Tasks are things to finish; habits are things to repeat.|Невеликий список справ поруч із вашими проєктами. Завдання — те, що треба завершити; звички — те, що треба повторювати.|Mała lista spraw obok Twoich projektów. Zadania to rzeczy do skończenia; nawyki to rzeczy do powtarzania.
Switch between tasks and habits. The number shows the habits done today.|Перемикання між завданнями та звичками. Число показує, скільки звичок виконано сьогодні.|Przełączanie między zadaniami a nawykami. Liczba pokazuje nawyki wykonane dzisiaj.
Project filter: show the tasks of one folder.|Фільтр за проєктом: показати завдання однієї теки.|Filtr projektu: pokaż zadania jednego folderu.
Dictate a task by voice.|Надиктувати завдання голосом.|Podyktuj zadanie głosem.
New task or habit, with all its options.|Нове завдання або звичка з усіма параметрами.|Nowe zadanie lub nawyk ze wszystkimi opcjami.
Tasks are optional. Turn them on or off in Settings → Behaviour → Tasks and habits.|Завдання необов’язкові. Увімкнути чи вимкнути їх можна в Налаштуваннях → Поведінка → Завдання і звички.|Zadania są opcjonalne. Włącz lub wyłącz je w Ustawieniach → Zachowanie → Zadania i nawyki.
Write it down in a second, add details only when you need them.|Запишіть за секунду, а деталі додайте лише тоді, коли вони потрібні.|Zapisz w sekundę, a szczegóły dodaj tylko wtedy, gdy są potrzebne.
Send the report to the client|Надіслати звіт клієнту|Wysłać raport klientowi
Review the design|Переглянути дизайн|Przejrzeć projekt graficzny
Type a task and press Enter. A simple task needs nothing more.|Введіть завдання й натисніть Enter. Простому завданню більше нічого не треба.|Wpisz zadanie i naciśnij Enter. Proste zadanie nie potrzebuje niczego więcej.
Tasks are grouped by deadline: Overdue, Today, Upcoming and No deadline.|Завдання згруповано за дедлайном: «Прострочені», «Сьогодні», «Найближчі» й «Без дедлайну».|Zadania są pogrupowane według terminu: „Zaległe”, „Dzisiaj”, „Nadchodzące” i „Bez terminu”.
Click the circle to complete a task.|Клацніть кружечок, щоб позначити завдання виконаним.|Kliknij kółko, aby oznaczyć zadanie jako wykonane.
Open a task to add a deadline, a reminder, a priority, a repeat, a project and linked pages.|Відкрийте завдання, щоб додати дедлайн, нагадування, пріоритет, повторення, проєкт і прив’язані сторінки.|Otwórz zadanie, aby dodać termin, przypomnienie, priorytet, powtarzanie, projekt i powiązane strony.
A task with a project shows as a counter on that folder in the tree.|Завдання з проєктом видно як лічильник на відповідній теці в дереві.|Zadanie z projektem widać jako licznik na tym folderze w drzewie.
A habit is something you tick off day by day. The grid shows how it is going.|Звичка — це те, що ви відмічаєте день за днем. Сітка показує, як ідуть справи.|Nawyk to coś, co odhaczasz dzień po dniu. Siatka pokazuje, jak Ci idzie.
Read 20 pages|Прочитати 20 сторінок|Przeczytać 20 stron
Tick the habit for today.|Відмітьте звичку за сьогодні.|Odhacz nawyk na dziś.
Each square is a day. Click a square to mark it; right-click it to skip that day.|Кожен квадрат — це день. Клацніть квадрат, щоб відмітити його; права кнопка — пропустити цей день.|Każdy kwadrat to dzień. Kliknij kwadrat, aby go zaznaczyć; prawy przycisk pomija ten dzień.
The streak: how many days, weeks or months in a row.|Серія: скільки днів, тижнів або місяців поспіль.|Seria: ile dni, tygodni lub miesięcy z rzędu.
Schedule: every day, chosen days, a few times a week or a month, or every few days.|Розклад: щодня, у вибрані дні, кілька разів на тиждень чи місяць або раз на кілька днів.|Harmonogram: codziennie, w wybrane dni, kilka razy w tygodniu lub miesiącu albo co kilka dni.
Goal: done once, an amount such as 8 glasses of water, or a list of steps.|Ціль: виконати один раз, певна кількість (наприклад, 8 склянок води) або перелік кроків.|Cel: wykonać raz, określona ilość (na przykład 8 szklanek wody) albo lista kroków.
Make the habit view yours|Налаштуйте вигляд звичок під себе|Dopasuj widok nawyków do siebie
The sliders button at the top of Habits changes how the habits are laid out.|Кнопка з повзунками вгорі «Звичок» змінює те, як розкладено звички.|Przycisk z suwakami u góry „Nawyków” zmienia sposób ułożenia nawyków.
Layout: tiles, a grid or a list.|Вигляд: плитка, сітка або список.|Układ: kafelki, siatka lub lista.
Groups: by part of the day (morning, afternoon, evening) or by category.|Групи: за частиною дня (ранок, день, вечір) або за категорією.|Grupy: według pory dnia (rano, popołudnie, wieczór) lub kategorii.
Sort and filter: by name, by streak, or only what is still waiting today.|Сортування і фільтр: за назвою, за серією або лише те, що ще чекає сьогодні.|Sortowanie i filtr: według nazwy, serii albo tylko to, co jeszcze czeka dzisiaj.
Reminders, voice and the tabs view|Нагадування, голос і вкладка «Вкладки»|Przypomnienia, głos i widok kart
Tasks reach beyond their own view.|Завдання працюють не лише у своїй вкладці.|Zadania działają nie tylko we własnym widoku.
“Project Website. Send the report. Tomorrow at three.”|«Проєкт Сайт. Надіслати звіт. Завтра о третій».|„Projekt Strona. Wysłać raport. Jutro o trzeciej”.
Reminders: Chrome shows a notification at the time you set.|Нагадування: Chrome показує сповіщення у вказаний вами час.|Przypomnienia: Chrome pokazuje powiadomienie o ustawionej godzinie.
Dictate: say the project, the task and the deadline in one go. It needs a Gemini key.|Диктування: назвіть проєкт, завдання й дедлайн одним реченням. Потрібен ключ Gemini.|Dyktowanie: powiedz projekt, zadanie i termin za jednym razem. Wymaga klucza Gemini.
Today’s tasks can show in the Tabs view, above or below the pins: Settings → Behaviour → Tasks and habits.|Завдання на сьогодні можна показувати у «Вкладках», над закріпленими або під ними: Налаштування → Поведінка → Завдання і звички.|Dzisiejsze zadania można pokazywać w widoku kart, nad przypiętymi lub pod nimi: Ustawienia → Zachowanie → Zadania i nawyki.
Search finds tasks too, and can add a new one.|Пошук знаходить і завдання, а також може додати нове.|Wyszukiwanie znajduje też zadania i może dodać nowe.
How this view works|Як працює ця вкладка|Jak działa ten widok
New here?|Ви тут уперше?|Pierwszy raz tutaj?
See what Side Buddy is for and how to use it, in pictures.|Подивіться в картинках, для чого потрібен Side Buddy і як ним користуватися.|Zobacz na obrazkach, do czego służy Side Buddy i jak z niego korzystać.
Show me|Показати|Pokaż
How it works|Як це працює|Jak to działa
An illustrated guide to the extension, view by view.|Ілюстрований довідник розширення, вкладка за вкладкою.|Ilustrowany przewodnik po rozszerzeniu, widok po widoku.
Guides|Довідники|Przewodniki
Step {0} of {1}|Крок {0} із {1}|Krok {0} z {1}
Next step|Далі|Dalej
A local home for tabs, bookmarks and projects. No account or analytics. Optional activity recording stays in this browser unless you export it. Gemini is used only when you add your own key.|Локальний простір для вкладок, закладок і проєктів. Без акаунта й аналітики. Необов’язкові записи активності залишаються в цьому браузері, доки ви їх не експортуєте. Gemini використовується лише тоді, коли ви додасте власний ключ.|Lokalna przestrzeń na karty, zakładki i projekty. Bez konta i analityki. Opcjonalne dane aktywności zostają w tej przeglądarce, dopóki ich nie wyeksportujesz. Gemini działa tylko wtedy, gdy dodasz własny klucz.
More extensions by the author|Інші розширення автора|Inne rozszerzenia autora
Other free Chrome extensions from the same author. Opens in the Chrome Web Store.|Інші безкоштовні розширення Chrome від того ж автора. Відкриваються в Chrome Web Store.|Inne darmowe rozszerzenia Chrome od tego samego autora. Otwierają się w Chrome Web Store.
No mouse or keyboard for this long stops the clock, so a page left open while you are away is not counted. It starts again with your next move. A locked screen always pauses. Tabs playing sound still count as background time if that is on.|Якщо стільки часу не торкатися миші чи клавіатури, облік зупиняється, тож сторінка, залишена відкритою, поки вас немає, не рахується. Облік продовжується з вашою наступною дією. Заблокований екран завжди ставить на паузу. Вкладки зі звуком і далі рахуються як фонові, якщо це ввімкнено.|Brak ruchu myszy i klawiatury przez ten czas zatrzymuje licznik, więc strona zostawiona otwarta pod Twoją nieobecność nie jest liczona. Licznik rusza przy następnym ruchu. Zablokowany ekran zawsze wstrzymuje. Karty z dźwiękiem nadal liczą się jako czas w tle, jeśli to jest włączone.
Hide key|Сховати ключ|Ukryj klucz
Show key|Показати ключ|Pokaż klucz
Copy key|Копіювати ключ|Kopiuj klucz
Chrome needs your permission to reach Gemini.|Chrome потрібен ваш дозвіл на доступ до Gemini.|Chrome potrzebuje Twojej zgody na dostęp do Gemini.
Allow|Дозволити|Zezwól
Default: Gemini 3.5 Flash-Lite. Load models to see every model your key can use.|Типово: Gemini 3.5 Flash-Lite. Завантажте моделі, щоб побачити всі, доступні для вашого ключа.|Domyślnie: Gemini 3.5 Flash-Lite. Wczytaj modele, aby zobaczyć wszystkie dostępne dla Twojego klucza.
Changes save automatically|Зміни зберігаються автоматично|Zmiany zapisują się automatycznie
Go back to the settings you had when you opened this page|Повернути налаштування, які були, коли ви відкрили цю сторінку|Przywróć ustawienia, które były po otwarciu tej strony
Undo changes|Скасувати зміни|Cofnij zmiany
Default model and recap language; the key is kept|Типова модель і мова підсумків; ключ залишається|Domyślny model i język podsumowań; klucz zostaje
Reset to defaults|Типові налаштування|Przywróć domyślne
Removes the key from this browser. AI features stop until you add one again.|Видаляє ключ із цього браузера. Функції ШІ не працюватимуть, доки ви не додасте його знову.|Usuwa klucz z tej przeglądarki. Funkcje AI przestaną działać, dopóki nie dodasz go ponownie.
Views and search above the tree, like a browser toolbar.|Вкладки й пошук над деревом, як панель інструментів браузера.|Widoki i wyszukiwanie nad drzewem, jak pasek narzędzi przeglądarki.
Views and search under the tree, close to the thumb on a touch screen.|Вкладки й пошук під деревом, ближче до пальця на сенсорному екрані.|Widoki i wyszukiwanie pod drzewem, bliżej kciuka na ekranie dotykowym.
Workspaces as a JSON file|Простори у файлі JSON|Obszary w pliku JSON
A file with your workspaces, folders and saved links only, to move them to another browser or share one workspace. Settings, activity and tasks are not in it; Full backup above keeps everything.|Файл лише з вашими просторами, теками й збереженими посиланнями, щоб перенести їх в інший браузер або поділитися одним простором. Налаштувань, активності й завдань у ньому немає; повна резервна копія вище зберігає все.|Plik tylko z Twoimi obszarami, folderami i zapisanymi linkami, aby przenieść je do innej przeglądarki lub udostępnić jeden obszar. Nie ma w nim ustawień, aktywności ani zadań; pełna kopia zapasowa powyżej zachowuje wszystko.
Importing adds the saved links to what you have, without deleting anything. Routing rules from the file arrive turned off.|Імпорт додає збережені посилання до наявних і нічого не видаляє. Правила автосортування з файлу надходять вимкненими.|Import dodaje zapisane linki do istniejących i niczego nie usuwa. Reguły przenoszenia z pliku trafiają wyłączone.
Tree and folders|Дерево й теки|Drzewo i foldery
How folders and tabs are ordered and grouped.|Як упорядковуються та групуються теки й вкладки.|Jak foldery i karty są ułożone i grupowane.
Folders and tabs keep the order they were added in, so a tab can sit between folders.|Теки й вкладки йдуть у порядку додавання, тож вкладка може опинитися між теками.|Foldery i karty zachowują kolejność dodania, więc karta może stać między folderami.
New and moved-in tabs go below the folders. A tab stays between folders only when you drag it there.|Нові та переміщені вкладки стають під теками. Вкладка опиниться між теками, лише якщо ви перетягнете її туди.|Nowe i przeniesione karty trafiają pod foldery. Karta stoi między folderami tylko wtedy, gdy ją tam przeciągniesz.
A tab opened from another one is placed right after it, at the same level.|Вкладка, відкрита з іншої, стає одразу після неї, на тому ж рівні.|Karta otwarta z innej staje zaraz po niej, na tym samym poziomie.
It is also indented under that tab with a small arrow. Both stay in the same folder.|Вона ще й зсувається під ту вкладку з маленькою стрілкою. Обидві лишаються в тій самій теці.|Dodatkowo jest wcięta pod tą kartą z małą strzałką. Obie zostają w tym samym folderze.
A tab opened from a pin lands in the open folder, like any other new tab.|Вкладка, відкрита із закріпленої, потрапляє у відкриту теку, як будь-яка нова вкладка.|Karta otwarta z przypiętej trafia do otwartego folderu, jak każda nowa karta.
A folder named after the pin appears first in its workspace and collects the tabs the pin opens. It disappears once it is empty.|На початку простору з’являється тека з назвою закріпленої вкладки й збирає вкладки, які та відкриває. Порожня тека зникає.|Na początku obszaru pojawia się folder nazwany jak przypięta karta i zbiera otwierane z niej karty. Pusty folder znika.
The row is hidden and the panel shows a single workspace.|Рядок приховано, панель показує один простір.|Wiersz jest ukryty, a panel pokazuje jeden obszar.
A row at the top of the panel shows the current workspace. Click it to switch to another one.|Рядок угорі панелі показує поточний простір. Натисніть його, щоб перейти до іншого.|Wiersz u góry panelu pokazuje bieżący obszar. Kliknij go, aby przełączyć na inny.
Opening pages and duplicates|Відкриття сторінок і дублікати|Otwieranie stron i duplikaty
What happens when a page you open is already open or saved.|Що відбувається, коли сторінка, яку ви відкриваєте, вже відкрита чи збережена.|Co się dzieje, gdy otwierana strona jest już otwarta lub zapisana.
For saved links you open from the tree.|Для збережених посилань, які ви відкриваєте з дерева.|Dla zapisanych linków otwieranych z drzewa.
Every click on a saved link opens a new tab, even when the page is already open.|Кожне натискання на збережене посилання відкриває нову вкладку, навіть якщо сторінка вже відкрита.|Każde kliknięcie zapisanego linku otwiera nową kartę, nawet gdy strona jest już otwarta.
Chrome jumps to the tab that already has this address, in any window.|Chrome переходить на вкладку, де ця адреса вже відкрита, у будь-якому вікні.|Chrome przechodzi do karty, która ma już ten adres, w dowolnym oknie.
For links, bookmarks, pages from other apps and addresses typed in a new tab.|Для посилань, закладок, сторінок з інших програм і адрес, введених у новій вкладці.|Dla linków, zakładek, stron z innych aplikacji i adresów wpisanych w nowej karcie.
Every page opens as a new tab next to the one it came from.|Кожна сторінка відкривається новою вкладкою поруч із тією, з якої її відкрито.|Każda strona otwiera się jako nowa karta obok tej, z której pochodzi.
An open copy is shown and the new tab closes; a saved link becomes the new tab, in its own folder. Pinned tabs, archived folders and tabs restored at startup are left alone. A copy you make on purpose stays: Chrome's Duplicate, a middle click on Reload, or Duplicate in the panel. Tabs in an AI agent's group are never checked or closed.|Показується вже відкрита копія, а нова вкладка закривається; збережене посилання стає новою вкладкою у своїй теці. Закріплені вкладки, архівні теки та вкладки, відновлені під час запуску, не зачіпаються. Копія, зроблена навмисно, залишається: «Дублювати» в Chrome, клік середньою кнопкою миші на «Оновити» або «Дублювати» в панелі. Вкладки в групі ШІ-агента ніколи не перевіряються і не закриваються.|Pokazywana jest otwarta kopia, a nowa karta się zamyka; zapisany link staje się nową kartą we własnym folderze. Przypięte karty, zarchiwizowane foldery i karty przywrócone przy starcie zostają bez zmian. Kopia zrobiona celowo zostaje: „Duplikuj” w Chrome, kliknięcie środkowym przyciskiem na „Odśwież” albo „Duplikuj” w panelu. Karty w grupie agenta AI nigdy nie są sprawdzane ani zamykane.
Closing and cleanup|Закриття й прибирання|Zamykanie i porządki
Closing tabs, and tidying what you no longer use.|Закриття вкладок і прибирання того, чим ви більше не користуєтеся.|Zamykanie kart i porządkowanie tego, czego już nie używasz.
Only Save & close is shown. Hold it for 1.5 seconds to close the tab without saving.|Показано лише «Зберегти й закрити». Утримуйте її 1,5 секунди, щоб закрити вкладку без збереження.|Widoczne jest tylko „Zapisz i zamknij”. Przytrzymaj 1,5 sekundy, aby zamknąć kartę bez zapisywania.
Close sits beside Save & close and closes the tab without keeping its link.|«Закрити» стоїть поруч із «Зберегти й закрити» і закриває вкладку, не зберігаючи посилання.|„Zamknij” stoi obok „Zapisz i zamknij” i zamyka kartę bez zachowania linku.
With a time set|Із заданим часом|Z ustawionym czasem
No suggestions; folders stay as they are.|Без пропозицій; теки лишаються як є.|Bez propozycji; foldery zostają bez zmian.
Open tabs stay loaded and keep using memory until you close them.|Відкриті вкладки лишаються завантаженими й займають пам’ять, доки ви їх не закриєте.|Otwarte karty zostają załadowane i zajmują pamięć, dopóki ich nie zamkniesz.
Chrome keeps the tab and its address; only the page is unloaded. The tab you are viewing, tabs playing sound and tabs set to Never sleep stay loaded.|Chrome зберігає вкладку та її адресу; вивантажується лише сторінка. Вкладка, яку ви переглядаєте, вкладки зі звуком і позначені «Не присипляти» лишаються завантаженими.|Chrome zachowuje kartę i jej adres; zwalniana jest tylko strona. Oglądana karta, karty z dźwiękiem i oznaczone „Nie usypiaj” zostają załadowane.
Turns open tabs you forgot about into saved links.|Перетворює забуті відкриті вкладки на збережені посилання.|Zamienia zapomniane otwarte karty w zapisane linki.
Open tabs stay open, however long they go unused.|Відкриті вкладки лишаються відкритими, хоч би скільки ними не користувалися.|Otwarte karty zostają otwarte, niezależnie od tego, jak długo są nieużywane.
Once an hour, tabs untouched for this long are saved and closed; the link stays in the same place. The tab you are viewing, pinned tabs, tabs playing sound and tabs set to Keep open stay.|Щогодини вкладки, яких стільки часу не торкалися, зберігаються й закриваються; посилання лишається на тому ж місці. Вкладка, яку ви переглядаєте, закріплені, зі звуком і позначені «Не закривати» лишаються.|Co godzinę karty nieużywane przez ten czas są zapisywane i zamykane; link zostaje w tym samym miejscu. Oglądana karta, przypięte, z dźwiękiem i oznaczone „Nie zamykaj” zostają.
AI agent tabs|Вкладки ШІ-агентів|Karty agentów AI
Tab groups that AI agents such as Claude open in Chrome.|Групи вкладок, які ШІ-агенти, як-от Claude, відкривають у Chrome.|Grupy kart, które agenci AI, tacy jak Claude, otwierają w Chrome.
Agent groups are listed with your other folders.|Групи агентів показуються разом з іншими вашими теками.|Grupy agentów są wyświetlane razem z innymi folderami.
A group whose name starts with an emoji, like Claude’s ✅ and ⌛ groups, goes to Agents. Right-click a folder to move it in or out yourself.|Група, назва якої починається з емодзі, як-от групи ✅ і ⌛ від Claude, потрапляє в «Агенти». Клацніть теку правою кнопкою, щоб перемістити її туди чи звідти вручну.|Grupa, której nazwa zaczyna się od emoji, jak grupy ✅ i ⌛ Claude’a, trafia do „Agentów”. Kliknij folder prawym przyciskiem, aby samodzielnie go tam przenieść lub stamtąd wyjąć.
Agent groups stay open until you close them.|Групи агентів лишаються відкритими, доки ви їх не закриєте.|Grupy agentów zostają otwarte, dopóki ich nie zamkniesz.
The clock restarts whenever the agent changes the group or you look at one of its tabs. Closed tabs go to Recently removed; saved links, tabs playing sound, Keep open tabs and the tab you are viewing stay.|Відлік починається знову щоразу, коли агент змінює групу або ви дивитеся одну з її вкладок. Закриті вкладки потрапляють у «Нещодавно видалені»; збережені посилання, вкладки зі звуком, позначені «Не закривати» і вкладка, яку ви переглядаєте, лишаються.|Licznik startuje od nowa, gdy agent zmieni grupę lub gdy zajrzysz do jednej z jej kart. Zamknięte karty trafiają do „Ostatnio usuniętych”; zapisane linki, karty z dźwiękiem, oznaczone „Nie zamykaj” i oglądana karta zostają.
To-dos with deadlines and reminders, and daily habits.|Справи з термінами й нагадуваннями та щоденні звички.|Zadania z terminami i przypomnieniami oraz codzienne nawyki.
The Tasks view and reminders are hidden. Your tasks are kept.|Вкладку «Завдання» й нагадування приховано. Ваші завдання зберігаються.|Widok zadań i przypomnienia są ukryte. Twoje zadania zostają zachowane.
Tasks can belong to a workspace, a folder or a tab. Folders show how many open tasks they hold. Reminders use Chrome notifications.|Завдання можуть належати до простору, теки чи вкладки. Теки показують, скільки в них відкритих завдань. Нагадування приходять сповіщеннями Chrome.|Zadania mogą należeć do obszaru, folderu lub karty. Foldery pokazują, ile mają otwartych zadań. Przypomnienia przychodzą jako powiadomienia Chrome.
Sound and media|Звук і медіа|Dźwięk i multimedia
Controls for tabs that play sound, and the volume bar.|Керування вкладками зі звуком і повзунок гучності.|Sterowanie kartami z dźwiękiem i suwak głośności.
Tabs playing sound show only the speaker and mute.|Вкладки зі звуком показують лише динамік і вимкнення звуку.|Karty z dźwiękiem pokazują tylko głośnik i wyciszenie.
Play/pause, previous and next appear on the tab, with a volume bar when you hover the speaker. Chrome asks once for access to sites, because the buttons work inside the page.|На вкладці з’являються відтворення/пауза, попередній і наступний, а при наведенні на динамік — повзунок гучності. Chrome один раз попросить доступ до сайтів, бо кнопки працюють усередині сторінки.|Na karcie pojawiają się odtwarzanie/pauza, poprzedni i następny, a po najechaniu na głośnik — suwak głośności. Chrome raz poprosi o dostęp do stron, bo przyciski działają wewnątrz strony.
Click the speaker in the header to see what is playing.|Натисніть динамік у заголовку, щоб побачити, що грає.|Kliknij głośnik w nagłówku, aby zobaczyć, co gra.
The panel opens by itself when a tab makes sound and closes when nothing is playing, paused or muted.|Панель відкривається сама, коли вкладка відтворює звук, і закривається, коли нічого не грає, не на паузі й не вимкнено.|Panel otwiera się sam, gdy karta wydaje dźwięk, i zamyka, gdy nic nie gra, nie jest wstrzymane ani wyciszone.
The bar stops at any whole percent.|Повзунок зупиняється на будь-якому цілому відсотку.|Suwak zatrzymuje się na dowolnym pełnym procencie.
The volume moves in whole percents.|Гучність змінюється цілими відсотками.|Głośność zmienia się o pełne procenty.
Dragging and the arrow keys move the volume by 0.1 %, and the number shows one decimal. Snapping to marks turns off. YouTube and some players round to whole percents.|Перетягування й клавіші-стрілки змінюють гучність на 0,1 %, а число показує один знак після коми. Прив’язка до позначок вимикається. YouTube і деякі плеєри округлюють до цілих відсотків.|Przeciąganie i strzałki zmieniają głośność o 0,1 %, a liczba pokazuje jedno miejsce po przecinku. Przyciąganie do znaczników się wyłącza. YouTube i niektóre odtwarzacze zaokrąglają do pełnych procentów.
Keyboard shortcuts|Сполучення клавіш|Skróty klawiszowe
Keys for search and other panel commands.|Клавіші для пошуку та інших команд панелі.|Klawisze do wyszukiwania i innych poleceń panelu.
Search results|Результати пошуку|Wyniki wyszukiwania
Article|Стаття|Artykuł
Video|Відео|Wideo
Inbox|Вхідні|Skrzynka
Pull request|Пул-реквест|Pull request
Hold for 1.5 s to close|Утримуйте 1,5 с, щоб закрити|Przytrzymaj 1,5 s, aby zamknąć
Shown|Показано|Pokazana
No second tab|Без другої вкладки|Bez drugiej karty
The new copy closes|Нова копія закривається|Nowa kopia się zamyka
Close empty tabs|Закривати порожні вкладки|Zamykaj puste karty
For about:blank pages and extra New Tab pages.|Для сторінок about:blank і зайвих нових вкладок.|Dla stron about:blank i nadmiarowych nowych kart.
Empty tabs stay open until you close them.|Порожні вкладки лишаються відкритими, доки ви їх не закриєте.|Puste karty zostają otwarte, dopóki ich nie zamkniesz.
about:blank tabs in the background close after a few seconds, and each window keeps only one New Tab page. The tab you are viewing, pinned tabs and pages still loading are left alone. Tabs in an AI agent's group are never checked or closed.|Вкладки about:blank у фоні закриваються за кілька секунд, а в кожному вікні лишається лише одна нова вкладка. Вкладка, яку ви переглядаєте, закріплені вкладки та сторінки, що ще завантажуються, не зачіпаються. Вкладки в групі ШІ-агента ніколи не перевіряються і не закриваються.|Karty about:blank w tle zamykają się po kilku sekundach, a w każdym oknie zostaje tylko jedna nowa karta. Karta, którą oglądasz, przypięte karty i strony, które wciąż się ładują, pozostają bez zmian. Karty w grupie agenta AI nigdy nie są sprawdzane ani zamykane.
Empty tabs close|Порожні вкладки закриваються|Puste karty się zamykają
Old project|Старий проєкт|Stary projekt
Unused for {0} days|Не використовувалася {0} дн.|Nieużywany od {0} dni
Both keep using memory|Обидві займають пам’ять|Obie zajmują pamięć
Reloads when opened|Перезавантажиться під час відкриття|Wczyta się po otwarciu
Stays open|Лишається відкритою|Zostaje otwarta
Saved link, same place|Збережене посилання на тому ж місці|Zapisany link w tym samym miejscu
Agent task|Завдання агента|Zadanie agenta
Stays until you close it|Лишається, доки ви не закриєте|Zostaje, dopóki jej nie zamkniesz
Moved to Recently removed|Переміщено в «Нещодавно видалені»|Przeniesiono do „Ostatnio usuniętych”
Send the report|Надіслати звіт|Wysłać raport
On|Увімкнено|Włączone
Now|Зараз|Teraz
Open all saved tabs · archived ones stay closed|Відкрити всі збережені вкладки · архівні лишаться закритими|Otwórz wszystkie zapisane karty · zarchiwizowane zostaną zamknięte
{0} archived|в архіві: {0}|w archiwum: {0}
In a new window|У новому вікні|W nowym oknie
No matching items. Try another term.|Нічого не знайдено. Змініть запит.|Brak wyników. Zmień zapytanie.
Joins repeated visits to one site|Об’єднує повторні відвідування одного сайту|Łączy powtórne wizyty na jednej stronie
When|Коли|Kiedy
After|Після|Po
min of work|хв роботи|min pracy
Maintenance|Обслуговування|Konserwacja
Download diagnostics|Завантажити діагностику|Pobierz diagnostykę
Gemini reads titles, addresses and folder names, never page contents. Nothing moves until you apply the result.|Gemini читає назви, адреси й назви тек, але не вміст сторінок. Нічого не переміщується, доки ви не застосуєте результат.|Gemini czyta tytuły, adresy i nazwy folderów, nigdy treść stron. Nic się nie przenosi, dopóki nie zastosujesz wyniku.
Groups are made per window. Pinned tabs and saved addresses stay as they are.|Групи створюються окремо для кожного вікна. Закріплені вкладки й збережені адреси не змінюються.|Grupy powstają osobno w każdym oknie. Przypięte karty i zapisane adresy pozostają bez zmian.
Everything in one file: workspaces, tabs, folders, notes, rules, tasks and habits, snapshots, trash, tracker and work day history, AI recaps and settings.|Усе в одному файлі: простори, вкладки, теки, нотатки, правила, завдання і звички, знімки, кошик, історія обліку й робочого дня, ШІ-підсумки та налаштування.|Wszystko w jednym pliku: obszary, karty, foldery, notatki, reguły, zadania i nawyki, migawki, kosz, historia trackera i dnia pracy, podsumowania AI i ustawienia.
Tree|Дерево|Drzewo
{0} of {1} on|Увімкнено {0} з {1}|Włączone {0} z {1}
Shared across all folders and workspaces. Drag a status by its handle, or use ↑ / ↓, to set the order shown in folder selectors. Choose a status in a folder’s menu. Colors match Chrome’s group palette; enable Color follows status to also color its folder icon and mapped Chrome groups.|Спільні для всіх тек і просторів. Перетягніть статус за ручку або скористайтеся ↑ / ↓, щоб задати порядок у списках вибору. Статус вибирається в меню теки. Кольори відповідають палітрі груп Chrome; увімкніть «Колір за статусом», щоб також фарбувати значок теки та пов’язані групи Chrome.|Wspólne dla wszystkich folderów i obszarów. Przeciągnij status za uchwyt lub użyj ↑ / ↓, aby ustawić kolejność na listach wyboru. Status wybierasz w menu folderu. Kolory odpowiadają palecie grup Chrome; włącz „Kolor według statusu”, aby kolorować też ikonę folderu i powiązane grupy Chrome.
Drag to reorder|Перетягніть, щоб змінити порядок|Przeciągnij, aby zmienić kolejność
After 1 day|Через 1 день|Po 1 dniu
Two buttons, no holding|Дві кнопки, без утримання|Dwa przyciski, bez przytrzymywania
the tab closes and its link stays in the tree, to reopen later.|вкладка закривається, а посилання лишається в дереві, щоб відкрити пізніше.|karta się zamyka, a link zostaje w drzewie, aby otworzyć ją później.
the tab closes without keeping its link. Shown only when this is on.|вкладка закривається без збереження посилання. Видно лише тоді, коли це ввімкнено.|karta się zamyka bez zachowania linku. Widoczne tylko, gdy to jest włączone.
Hold to close|Утримати, щоб закрити|Przytrzymaj, aby zamknąć
while this is off, keep Save & close pressed: a ring fills and the tab closes without saving.|поки це вимкнено, утримуйте «Зберегти й закрити»: кільце заповнюється, і вкладка закривається без збереження.|gdy to jest wyłączone, przytrzymaj „Zapisz i zamknij”: pierścień się wypełnia i karta zamyka się bez zapisywania.
the tree of workspaces, folders and tabs.|дерево просторів, тек і вкладок.|drzewo obszarów, folderów i kart.
Chrome bookmarks and saved pages.|закладки Chrome і збережені сторінки.|zakładki Chrome i zapisane strony.
time spent on sites today.|час, проведений на сайтах сьогодні.|czas spędzony dziś na stronach.
to-dos and habits. Appears only while this is on.|справи й звички. З’являється лише тоді, коли це ввімкнено.|zadania i nawyki. Pojawia się tylko, gdy to jest włączone.
AI tools, with your Gemini key.|інструменти ШІ з вашим ключем Gemini.|narzędzia AI z Twoim kluczem Gemini.
find tabs, links, bookmarks and tasks.|пошук вкладок, посилань, закладок і завдань.|wyszukiwanie kart, linków, zakładek i zadań.
What the icons mean|Що означають іконки|Co oznaczają ikony
Volume at each point of the bar|Гучність у кожній точці повзунка|Głośność w każdym punkcie suwaka
Chart: volume along the bar for Linear, Custom and Perceptual|Графік: гучність уздовж повзунка для режимів «Лінійний», «Власний» і «Перцептивний»|Wykres: głośność wzdłuż suwaka dla trybów Liniowy, Własny i Percepcyjny
Start of bar|Початок повзунка|Początek suwaka
End|Кінець|Koniec
At {0} of the bar:|На {0} повзунка:|Na {0} suwaka:
Sync with Habit Wall|Синхронізація з Habit Wall|Synchronizacja z Habit Wall
Keeps tasks and habits the same here and in Habit Wall, the desktop app for Windows. It connects only to this computer; nothing goes online.|Завдання й звички однакові тут і в Habit Wall, настільній програмі для Windows. З'єднання лише з цим комп'ютером, нічого не йде в інтернет.|Zadania i nawyki są takie same tutaj i w Habit Wall, aplikacji na pulpit Windows. Łączy się tylko z tym komputerem, nic nie trafia do internetu.
Pairing code from Habit Wall → Settings → Side Buddy sync|Код з Habit Wall → Settings → Side Buddy sync|Kod z Habit Wall → Settings → Side Buddy sync
Paste the code to start syncing.|Вставте код, щоб почати синхронізацію.|Wklej kod, aby zacząć synchronizację.
Last synced at {0}. Syncs every minute and after each change.|Остання синхронізація о {0}. Синхронізується щохвилини й після кожної зміни.|Ostatnia synchronizacja o {0}. Synchronizuje się co minutę i po każdej zmianie.
Connecting to Habit Wall…|З'єднання з Habit Wall…|Łączenie z Habit Wall…
Sync with Habit Wall stays off because Chrome did not allow the connection.|Синхронізація з Habit Wall вимкнена, бо Chrome не дозволив з'єднання.|Synchronizacja z Habit Wall pozostaje wyłączona, bo Chrome nie zezwolił na połączenie.
Habit Wall is not running, or sync is off in its settings.|Habit Wall не запущено, або синхронізацію вимкнено в його налаштуваннях.|Habit Wall nie działa albo synchronizacja jest wyłączona w jego ustawieniach.
The pairing code doesn’t match. Copy it again from Habit Wall.|Код не збігається. Скопіюйте його ще раз із Habit Wall.|Kod się nie zgadza. Skopiuj go ponownie z Habit Wall.
Habit Wall refused the connection.|Habit Wall відхилив з'єднання.|Habit Wall odrzucił połączenie.
Habit Wall could not sync. Try again later.|Habit Wall не зміг синхронізуватися. Спробуйте пізніше.|Habit Wall nie mógł się zsynchronizować. Spróbuj później.
Allow Side Buddy to connect to Habit Wall: turn the setting off and on again.|Дозвольте Side Buddy з'єднуватися з Habit Wall: вимкніть і знову ввімкніть налаштування.|Pozwól Side Buddy łączyć się z Habit Wall: wyłącz i ponownie włącz to ustawienie.
Habit Wall did not answer. Click Sync now, and if Chrome asks to allow access to your local network, allow it.|Habit Wall не відповів. Натисніть «Синхронізувати зараз» і, якщо Chrome спитає про доступ до локальної мережі, дозвольте.|Habit Wall nie odpowiedział. Kliknij „Synchronizuj teraz”, a jeśli Chrome zapyta o dostęp do sieci lokalnej, zezwól.
Sync now|Синхронізувати зараз|Synchronizuj teraz
Checking…|Перевірка…|Sprawdzanie…
Some tasks from Habit Wall could not be read, so nothing was changed.|Деякі завдання з Habit Wall не вдалося прочитати, тож нічого не змінено.|Niektórych zadań z Habit Wall nie udało się odczytać, więc nic nie zmieniono.
Leave reminders to Habit Wall|Нагадування лише в Habit Wall|Przypomnienia tylko w Habit Wall
Side Buddy shows no task or habit notifications while sync is on, since Habit Wall shows them on Windows.|Поки синхронізація увімкнена, Side Buddy не показує сповіщень про завдання і звички, бо їх показує Habit Wall у Windows.|Gdy synchronizacja jest włączona, Side Buddy nie pokazuje powiadomień o zadaniach i nawykach, bo pokazuje je Habit Wall w Windows.
Share with AI agents|Доступ для AI-агентів|Udostępnij agentom AI
Copies your activity to files on this computer, so Claude Code, Codex and other agents can read it by date. Nothing goes online.|Копіює вашу активність у файли на цьому комп'ютері, щоб Claude Code, Codex та інші агенти могли читати її за датою. Нічого не йде в інтернет.|Kopiuje twoją aktywność do plików na tym komputerze, aby Claude Code, Codex i inni agenci mogli ją czytać według daty. Nic nie trafia do internetu.
Last shared at {0} ({1} days). Updates every minute.|Востаннє передано о {0} (днів: {1}). Оновлюється щохвилини.|Ostatnio udostępniono o {0} (dni: {1}). Aktualizuje się co minutę.
Connecting to the agent bridge…|З'єднання з агентським мостом…|Łączenie z mostem agentów…
Install the bridge once, from the Side Buddy repository folder:|Один раз встановіть міст з теки репозиторію Side Buddy:|Zainstaluj most raz, z folderu repozytorium Side Buddy:
Chrome has not allowed Side Buddy to talk to the agent bridge.|Chrome не дозволив Side Buddy з'єднуватися з агентським мостом.|Chrome nie pozwolił Side Buddy łączyć się z mostem agentów.
The agent bridge is not installed for this extension yet. Run the install command below, then click Sync now.|Агентський міст ще не встановлено для цього розширення. Запустіть команду нижче й натисніть «Синхронізувати зараз».|Most agentów nie jest jeszcze zainstalowany dla tego rozszerzenia. Uruchom poniższe polecenie i kliknij Synchronizuj teraz.
The agent bridge stopped unexpectedly. Check that Node.js is installed, then run the install command again.|Агентський міст несподівано зупинився. Перевірте, що Node.js встановлено, і запустіть команду встановлення ще раз.|Most agentów nieoczekiwanie się zatrzymał. Sprawdź, czy Node.js jest zainstalowany, i uruchom polecenie instalacji ponownie.
Could not share activity with agents. Try again later.|Не вдалося передати активність агентам. Спробуйте пізніше.|Nie udało się udostępnić aktywności agentom. Spróbuj później.
Work day|Робочий день|Dzień pracy
Continue day|Продовжити день|Kontynuuj dzień
Start day|Почати день|Zacznij dzień
End day|Закінчити день|Zakończ dzień
{0} worked|відпрацьовано {0}|przepracowano {0}
Planned {0}–{1}|План: {0}–{1}|Plan: {0}–{1}
Lunch paused|Обід на паузі|Obiad wstrzymany
Break paused|Перерва на паузі|Przerwa wstrzymana
of lunch left|обіду лишилось|obiadu zostało
of the break left|перерви лишилось|przerwy zostało
over lunch|понад обід|ponad obiad
over the break|понад перерву|ponad przerwę
Back to work|До роботи|Wracam do pracy
Work for a moment; the rest keeps the time it has left.|Попрацювати хвилинку; відпочинок збереже час, що лишився.|Popracuj chwilę; odpoczynek zachowa pozostały czas.
Resume|Продовжити|Wznów
Ring when the time is over|Дзвонити, коли час вийде|Dzwoń, gdy czas minie
Do not ring when the time is over|Не дзвонити, коли час вийде|Nie dzwoń, gdy czas minie
{0} left today|Сьогодні лишилось {0}|Dziś zostało {0}
Worked today|Відпрацьовано сьогодні|Przepracowano dzisiaj
+{0} overtime|+{0} переробки|+{0} nadgodzin
until {0}|до {0}|do {0}
Day started at|Початок дня|Początek dnia
Change when the day started|Змінити час початку дня|Zmień godzinę rozpoczęcia dnia
from {0}|з {0}|od {0}
Away {0}–{1}. Count it as:|Вас не було {0}–{1}. Зарахувати як:|Nieobecność {0}–{1}. Policz jako:
Break|Перерва|Przerwa
Takes this time off the day; the planned finish moves later.|Забирає цей час із дня; плановий кінець зсувається пізніше.|Odejmuje ten czas od dnia; planowany koniec przesuwa się później.
Time off|Не робота|Poza pracą
Lunch|Обід|Obiad
break in {0}|перерва за {0}|przerwa za {0}
Vacation|Відпустка|Urlop
Sick leave|Лікарняний|Zwolnienie lekarskie
Public holiday|Свято|Święto
Day off|Вихідний|Dzień wolny
Outside the browser|Поза браузером|Poza przeglądarką
Work day is turned off.|Робочий день вимкнено.|Dzień pracy jest wyłączony.
Start and end your day by hand, take lunch and breaks with reminders, and see hours, overtime and time off in a calendar.|Починайте й закінчуйте день вручну, беріть обід і перерви з нагадуваннями, дивіться години, переробку й вихідні в календарі.|Zaczynaj i kończ dzień ręcznie, rób obiad i przerwy z przypomnieniami, sprawdzaj godziny, nadgodziny i dni wolne w kalendarzu.
Turn on Work day|Увімкнути робочий день|Włącz dzień pracy
Overtime|Переробка|Nadgodziny
Overtime to take back|Невикористана переробка|Niewykorzystane nadgodziny
Hours to take back|Скільки годин відгуляти|Ile godzin odebrać
Hours, e.g. 4|Години, напр. 4|Godziny, np. 4
Take back|Відгуляти|Odbierz
{0} taken back|{0} відгуляно|{0} odebrane
Hours come off the oldest days first; a day stops glowing once all of it is taken.|Години знімаються з найстаріших днів; день перестає світитися, коли з нього все відгуляно.|Godziny schodzą od najstarszych dni; dzień przestaje świecić, gdy odbierzesz z niego wszystko.
Work calendar|Робочий календар|Kalendarz pracy
Previous month|Попередній місяць|Poprzedni miesiąc
Next month|Наступний місяць|Następny miesiąc
This week|Цей тиждень|Ten tydzień
Day details|Деталі дня|Szczegóły dnia
Edit the day|Редагувати день|Edytuj dzień
Delete the day|Видалити день|Usuń dzień
Hours|Години|Godziny
Worked|Відпрацьовано|Przepracowano
Lunch and breaks|Обід і перерви|Obiad i przerwy
{0} left|лишилось {0}|zostało {0}
Taken back|Відгуляно|Odebrane
No work recorded.|Роботу не записано.|Brak zapisanej pracy.
Start|Початок|Początek
Lunch, min|Обід, хв|Obiad, min
Day type|Тип дня|Typ dnia
now|зараз|teraz
No sound|Без звуку|Bez dźwięku
Soft chime|М’який дзвіночок|Miękki dzwonek
Bell|Дзвін|Dzwon
Pop|Клац|Pyk
Work day settings|Налаштування робочого дня|Ustawienia dnia pracy
A manual timer beside the automatic tracker: start and end the day, take lunch and breaks, see hours and overtime. The tracker keeps recording pages as before.|Ручний таймер поруч з автоматичним обліком: починайте й закінчуйте день, беріть обід і перерви, дивіться години й переробку. Облік і далі записує сторінки, як раніше.|Ręczny stoper obok automatycznego rejestru: zaczynaj i kończ dzień, rób obiad i przerwy, sprawdzaj godziny i nadgodziny. Rejestr dalej zapisuje strony jak wcześniej.
Working hours|Робочі години|Godziny pracy
The length of a day: work after it counts as overtime.|Тривалість дня: робота понад неї рахується як переробка.|Długość dnia: praca ponad nią liczy się jako nadgodziny.
Working days|Робочі дні|Dni robocze
Remind me to start the day|Нагадувати почати день|Przypominaj o rozpoczęciu dnia
On working days from the start time, unless the day is marked as vacation or another day off.|У робочі дні від часу початку, якщо день не позначено як відпустку чи інший вихідний.|W dni robocze od godziny rozpoczęcia, chyba że dzień jest oznaczony jako urlop lub inny dzień wolny.
Remind me to end the day|Нагадувати закінчити день|Przypominaj o zakończeniu dnia
When the planned hours are worked. A late start or a long lunch moves it later.|Коли відпрацьовано планові години. Пізній початок чи довгий обід зсувають його пізніше.|Gdy przepracujesz zaplanowane godziny. Późny start lub długi obiad przesuwają je później.
Lunch reminder|Нагадування про обід|Przypomnienie o obiedzie
Remind about lunch|Нагадувати про обід|Przypominaj o obiedzie
After work, min|Після роботи, хв|Po pracy, min
At a time|О певній годині|O godzinie
Lunch length|Тривалість обіду|Długość obiadu
min|хв|min
Lunch is not work time. A longer lunch moves the end of the day later.|Обід не є робочим часом. Довший обід зсуває кінець дня пізніше.|Obiad nie jest czasem pracy. Dłuższy obiad przesuwa koniec dnia później.
Break reminders|Нагадування про перерви|Przypomnienia o przerwach
Suggest a break after|Пропонувати перерву після|Proponuj przerwę po
Break length|Тривалість перерви|Długość przerwy
Breaks a day|Перерви за день|Przerwy dziennie
Once this much is used, break reminders stop for the day.|Коли стільки використано, нагадування про перерви на сьогодні зупиняються.|Po wykorzystaniu tego czasu przypomnienia o przerwach ustają na dziś.
Start the break by itself|Починати перерву автоматично|Zaczynaj przerwę automatycznie
Off: a reminder asks first. On: the break starts when it comes due.|Вимкнено: нагадування спершу питає. Увімкнено: перерва починається, щойно настає її час.|Wyłączone: przypomnienie najpierw pyta. Włączone: przerwa zaczyna się, gdy nadejdzie jej czas.
Ask about time away|Питати про час відсутності|Pytaj o czas nieobecności
After the computer was idle or locked this long, choose whether that time was work, a break or time off.|Якщо комп’ютер простоював чи був заблокований стільки хвилин, оберіть, чи це була робота, перерва чи не робота.|Gdy komputer był bezczynny lub zablokowany tyle minut, wybierz, czy to była praca, przerwa czy czas poza pracą.
Reminder sound|Звук нагадувань|Dźwięk przypomnień
Plays with every reminder, and every minute after a rest is over until you return or mute it.|Грає з кожним нагадуванням і щохвилини після кінця відпочинку, доки ви не повернетесь чи не вимкнете його.|Gra przy każdym przypomnieniu i co minutę po końcu odpoczynku, dopóki nie wrócisz lub go nie wyciszysz.
Play the sound|Програти звук|Odtwórz dźwięk
Volume|Гучність|Głośność
Time to start the work day|Час почати робочий день|Czas zacząć dzień pracy
Your day is planned from {0} to {1}.|Ваш день заплановано з {0} до {1}.|Twój dzień jest zaplanowany od {0} do {1}.
The work day is done|Робочий день завершено|Dzień pracy zakończony
You have worked your planned hours. Anything more is overtime.|Ви відпрацювали планові години. Усе далі: переробка.|Zaplanowane godziny przepracowane. Wszystko ponad to nadgodziny.
Time for lunch|Час обідати|Czas na obiad
{0} minutes are set aside for it.|На нього відведено {0} хв.|Przeznaczono na niego {0} min.
Start lunch|Почати обід|Zacznij obiad
Time for a break|Час на перерву|Czas na przerwę
You have worked {0} minutes without one.|Ви працюєте {0} хв без перерви.|Pracujesz {0} min bez przerwy.
Start break|Почати перерву|Zacznij przerwę
Lunch is over|Обід закінчився|Obiad się skończył
The break is over|Перерва закінчилась|Przerwa się skończyła
{0} minutes have passed.|Минуло {0} хв.|Minęło {0} min.
Mute|Вимкнути звук|Wycisz
You were away for {0} minutes|Вас не було {0} хв|Nie było cię {0} min
It still counts as work unless you say otherwise.|Це все ще рахується як робота, якщо не вкажете інше.|To nadal liczy się jako praca, chyba że zdecydujesz inaczej.
Count as a break|Зарахувати як перерву|Policz jako przerwę
Take it off the day|Не рахувати як роботу|Odejmij od dnia
Start the work day first.|Спершу почніть робочий день.|Najpierw zacznij dzień pracy.
Too many days are stored.|Збережено забагато днів.|Zapisano zbyt wiele dni.
The start must be today, before now and before the first break.|Початок має бути сьогодні, раніше за теперішній час і першу перерву.|Początek musi być dzisiaj, przed obecną chwilą i przed pierwszą przerwą.
Finish the day before editing it.|Закінчіть день, перш ніж його редагувати.|Zakończ dzień, zanim go edytujesz.
The times must be inside that day, the end after the start.|Час має бути в межах цього дня, кінець після початку.|Godziny muszą mieścić się w tym dniu, koniec po początku.
Other work|Інша робота|Inna praca
Import from Work Buddy|Імпорт із Work Buddy|Import z Work Buddy
Choose the backup file from Work Buddy (Settings → Backup). Days, lunch and breaks, overtime already taken back, hours per project and the schedule come over; days already here stay as they are.|Оберіть файл резервної копії Work Buddy (Settings → Backup). Перенесуться дні, обіди й перерви, уже відгуляна переробка, години по проєктах і графік; дні, що вже є тут, лишаться як є.|Wybierz plik kopii zapasowej Work Buddy (Settings → Backup). Przeniosą się dni, obiady i przerwy, odebrane już nadgodziny, godziny na projekt i grafik; dni, które już tu są, zostaną bez zmian.
Choose file|Обрати файл|Wybierz plik
Added {0} days; {1} were already here.|Додано днів: {0}; уже були тут: {1}.|Dodano dni: {0}; już tu było: {1}.
This is not a Work Buddy backup file.|Це не файл резервної копії Work Buddy.|To nie jest plik kopii zapasowej Work Buddy.
`;
const seen = new Set<string>();
export const messages: Record<string, readonly [string, string]> = Object.fromEntries(
  rows
    .trim()
    .split('\n')
    .map((row) => {
      const [key, uk, pl] = row.split('|');
      if (!key || !uk || !pl) throw Error('Invalid translation row');
      if (seen.has(key)) throw Error('Duplicate translation row: ' + key);
      seen.add(key);
      return [key, [uk, pl] as const];
    }),
);
