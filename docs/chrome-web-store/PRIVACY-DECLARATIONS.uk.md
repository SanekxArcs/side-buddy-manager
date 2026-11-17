# Поля «Конфіденційність» Chrome Web Store

Перевірено за кодом 0.8.34. Це інструкція для власника: остаточні декларації в кабінеті підтверджує він. Враховано обробку на пристрої, а не лише передачу розробнику. Не вибирайте «дані не збираються». Не декларуйте невизначені майбутні можливості: якщо поведінка зміниться, оновіть декларації до випуску.

## Одна мета — вставити англійський текст

Help users organize, preserve and resume their browser work from one sidebar. Live tabs, saved links, native bookmarks, pinned resources and project folders form one browsing workspace. Page snapshots preserve selected resources; optional activity history shows time spent on those browser projects; optional Gemini tools help find and organize the same resources. Media controls operate tabs in that workspace. Core organization works locally without an account. AI and Work Buddy sharing require separate configuration.

## Дозволи

Кожен текст у [PERMISSIONS.md](PERMISSIONS.md) коротший за 1 000 символів. Є всі 11 обов’язкових API-дозволів, 3 необов’язкові й 4 шаблони необов’язкових хостів. Якщо кабінет має одне поле для хостів, використайте останній об’єднаний текст. Не переносіть шляхи до коду в поля магазину.

## Віддалений код

Вибрати **Ні**. Звернення до API саме по собі не є виконанням віддаленого коду. Готове пояснення:

All executable JavaScript, styles and fonts are bundled with the extension. Gemini and Work Buddy endpoints exchange data over HTTPS; model outputs are parsed and validated as data, never evaluated as code. Search and media injection use bundled code. Page capture loads the user-selected website normally in a temporary tab; that website’s code is not downloaded and executed as extension logic.

## Типи даних — обґрунтування вибору

Для поточної версії з довільними PNG/PDF/MHTML-знімками пропоную **консервативно позначити всі дев’ять категорій**, із наведеними нижче межами. Це не означає, що розширення цілеспрямовано шукає медичні чи фінансові відомості або передає всі ці дані розробнику. Чотири категорії нижче залежать від вмісту сторінки, яку користувач сам вирішив зберегти. Відсутність спеціального парсера не гарантує, що приватного вмісту немає у знімку. Такий вибір ширший за чотири основні категорії організатора саме через функцію архівування довільних сторінок.

| Поле в кабінеті | Вибір | Фактична підстава та межі |
| --- | --- | --- |
| Ідентифікаційна інформація | Так, умовний вміст | Ім’я, email чи адреса можуть бути у добровільно збереженому знімку сторінки, назві, URL або нотатці. Власна реєстрація не потрібна; окрему базу осіб не створюємо. |
| Медична інформація | Так, умовний вміст | Користувач може зберегти сторінку з власними медичними даними. Немає датчиків здоров’я, медичних інтеграцій або спеціального аналізу цих даних. |
| Фінансова й платіжна інформація | Так, умовний вміст | Знімок обраної користувачем сторінки може містити рахунок чи історію платежів. Немає оплати всередині розширення, збору карток або оцінювання кредитоспроможності. |
| Відомості для автентифікації | Так | Користувач вводить Gemini API key або імпортує Work Buddy write key. Ключі локальні; надсилаються відповідному API для автентифікації. Gemini key можна явно включити до незашифрованої копії. Cookies і паролі Chrome не читаємо через API. |
| Особисті засоби зв’язку | Так, умовний вміст | Користувач може явно зберегти сторінку пошти або чату. Немає окремої інтеграції зі скринькою, фонової синхронізації повідомлень чи їх автоматичної відправки. |
| Геодані | Так, обмежені | У записах активності є локальна часова зона, що може вказувати на регіон. Мережеві адресати також бачать IP запиту. Немає GPS, запиту geolocation або спеціального визначення координат. |
| Історія веб-пошуку / перегляду | Так | Назви й URL вкладок/закладок; після ввімкнення трекера — час, домени, адреси й переходи. Chrome history API не використовується, але це все одно дані перегляду. |
| Дії користувача | Так | Активна вкладка, інтервали роботи, idle/locked і необов’язкові типи переходів. Немає журналу введених клавіш, координат миші чи аналітики кліків. |
| Контент веб-сайту | Так | Посилання, назви, довільні PNG/PDF/MHTML-знімки; медіакерування читає стан плеєра й кнопки. Знімки зберігаються локально та не надсилаються Gemini. |

Якщо перед публікацією буде прибрано функцію довільних знімків або змінено її межі, перегляньте умовні категорії. Не знімайте їх лише через те, що дані залишаються локально. Це обережна рекомендація для наявної реалізації, а не твердження про те, що Google вимагає однакової класифікації кожного архіватора.

## Пояснення обробки даних — готовий текст

The extension handles browsing resources locally to organize and preserve the user’s browser work. Optional activity recording stores foreground website intervals and timezone; optional API integrations use user-provided credentials. User-requested page snapshots can contain sensitive personal, health, financial or communication content from the selected page; the extension does not target or categorize those contents. Snapshot files are not sent to Gemini or Work Buddy. Configured Gemini requests send relevant resource metadata and reviewed activity; enabled automatic bookmark filing can send new-bookmark metadata without another prompt. Work Buddy sharing is separately enabled. Link checks contact target websites directly. There is no advertising analytics, sale of user data, or credit assessment.

## Три обов’язкові підтвердження

Позначити всі три, якщо власник підтверджує описану практику:

1. Дані не продаються. Передача відбувається лише для описаних користувацьких функцій і в дозволених політикою випадках: Google Gemini, налаштований користувачем Work Buddy, адресати перевірки посилань, завантажені користувачем експорти. Не тлумачити перше формулювання як заяву «ми продаємо дані».
2. Дані не використовуються й не передаються для цілей поза організацією, збереженням і відновленням браузерної роботи.
3. Дані не використовуються для визначення кредитоспроможності чи надання кредитів.

## Політика приватності

Після публікації змін у публічній гілці main:

https://github.com/SanekxArcs/side-buddy-manager/blob/main/PRIVACY.md

До відправлення відкрийте URL без входу в GitHub і перевірте нову назву, дату та актуальний текст. Локальна наявність файла не робить оновлення доступним рецензенту. У цій роботі коміту, push чи завантаження в магазин немає.
