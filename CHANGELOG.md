# Changelog

- Prevent duplicates no longer closes your tab when an AI agent has just opened a copy of the same page and has not named its group yet.

- The × on the Agents heading closes every tab the agent opened. One caught before the agent grouped it used to move to Inbox instead.

- The panel stays quick with very deep folder trees.

- The settings button always stays in the bottom bar: in a narrow panel the views shrink to icons and the tracked time shows only where it fits.

- Selecting several items: the count and **Remove tabs** are always shown in full, and **Remove tabs** is the last button, so the second click cannot land on another one.

- Easier to read: small badges such as **Current** in every theme, and secondary text in Slate, Solarized and Petrol.

- A long value in a drop-down ends with … instead of a cut letter; point at it to read it in full.

- Settings in a narrow panel: a control that does not fit beside its label moves below it, so words no longer break in the middle, and the **Work day** page is no longer cut off on the right.

- **Undo** also keeps a page you visited in a new tab, and a link that **Redo** brought back from **Recently removed**.

- Folder and rule suggestions take the port into account, so localhost:3000 and localhost:8080 count as different sites and suggested address rules match them.

- Work day: one day the tracker cannot read no longer stops hours per project for the other days.

- A pin saved at an address where another closed pin had wandered no longer disappears, and neither does a link saved right after a restart.

- The bookmark duplicate finder treats different ports as different pages, so links to local services such as localhost:3000 and localhost:8080 are no longer offered for removal.

- **Undo** keeps links that appeared after the step you undo, in their place. They used to disappear, also from **Recently removed**.

- Work day: hours per project are counted again after you edit a finished day, and after a day left open is closed at midnight.

- A monthly task due on the 29th, 30th or 31st returns to that day after a shorter month. It used to stay on the 28th.

- Removing saved links keeps their saved address in **Recently removed**. Restoring one used to save the last visited page instead, or fail.

- Adding or turning on a rule says how many tabs it moved, and grouping tabs with AI offers **Undo**. Rule addresses are shortened in the middle, and **Untick all** helps when you want only one.

- **Add task** in the menu of a tab or folder writes the task over the tree instead of leaving it for the Tasks view.

- Item menu: the look and the name start folded too, so every section title is in sight. The rules switch shows only on tabs that rules can move.

- The pinned grid is set up in one place, the pencil above it. The second button with the same settings is gone.

- Deleting one bookmark or an empty folder happens at once, with **Undo**. **Collapse all** and **Expand all** moved to the bookmark tools menu.

- Keyboard focus no longer hides behind the bars of menus and dialogs, and comes back to pins and toolbar buttons too.

- **Move to…** in the bookmark menu works again: its folder list opened above the window.

- Rules work the same in a folder’s menu and in Auto group: one step, a message with the number of moved tabs, and **Undo**. The separate preview is gone. **Add rules** stays in sight above a long list.

- Closing search, New folder, Rename or a task returns the focus to where you were, also after a menu.

- A task or habit with something typed no longer closes on a stray click or Esc.

- “Every few days” and “times a month” accept any number: typing 14 used to give 24.

- Save page shows the saved bookmark’s own title and can change it without moving the bookmark.

- A task ticked in search stays for five seconds, so the tick can be taken back.

- Item menu: Rules, More and Notes start folded, so every section title is in sight. AI settings link to where a free Gemini key is made.

- **Undo** and **Recently removed** agree: undoing a delete takes the link out of Recently removed, and undoing a restore puts it back. Before, a restored link could end up in neither place.

- **Add rules** in Auto group adds all chosen rules as one step, with **Undo**. Rules show the end of the address, where they differ, and long lists are easier to tick.

- Search uses the panel’s width, so titles are cut less often.

- Dictation and the day recap say that they need a Gemini key and lead to it, instead of offering to try again.

- Restoring a link or a snapshot says where it went. The delete dialogs say that Undo does not reopen closed Chrome tabs.

- Closing any dialog returns the focus to where it was, and a click elsewhere keeps the focus there. In the work calendar the month arrows no longer move.

- One word per thing: saved address, automatic routing, merge, move and folder read the same everywhere.

- **Notify when filed** is a setting of its own. Turning it off used to take the notification permission from the whole extension, which also stopped task, habit and work day reminders.

- **Save addresses** for several tabs saves only the ones without an address and can be undone. It used to replace saved addresses silently.

- The menu of a tab or folder closes after **Switch to tab**, **Open all** and **Save & close**. Closing a menu from the keyboard returns the focus to where it was.

- A snapshot and a JSON import confirm that they are done, and **Undo** after merging workspaces shows inside Settings. The delete dialog names the folder.

- Auto group opens on Rules while there is no Gemini key. **Recent** in search lists pages, not folders. The work calendar has a **Today** button.

- Easier to read: stronger secondary text in Petrol, clearer habit boxes and status pills on selected rows, and fades instead of cut lines in search.

- Tree rows hold still: a folder's status pill no longer slides away when its buttons appear, so a click on it never lands on **Open group**. The house button shows only when a tab has moved away from its saved address.

- Saving, opening or closing several tabs says how many it was. **Select all in the list** takes the rows below and leaves the pinned tabs alone.

- Work calendar: the next months are open, so a holiday can be marked in advance.

- Arrow keys, Home and End work in the status and menu position menus. Search shows the part of the address that matched, and duplicate bookmarks show the folder that differs.

- Calmer details: no dots on closed pins, single dividers in tracker lists, wide habit cards that stay as low as narrow ones, and dates that show the year only when it is far away.

- Keyboard focus is visible everywhere: tree rows, item menus, tabs and the habit grid had lost their ring.

- **Clear completed** in Tasks asks a second time, says how many tasks go, and deletes only the ones on screen. A task ticked in the Tasks view stays five seconds with **Undo**, as on the main panel. Merging folders offers **Undo** too.

- Folder numbers add up: a folder shows the tabs outside its archive, the archive shows its own tabs, and a folder with nothing open is only an outline. Click a status pill to pick another status right there.

- Selecting several tabs: choosing a folder moves them at once, and the selection ends when the action is done.

- Work view: worked days carry a thin bar for their hours instead of a solid fill, overtime already taken back is named as such, and the totals name the week you look at.

- Search opens with **Recent**, and archived results keep their full title. Tab tooltips show the whole title above the address.

- Settings: field units sit after the field, the cards share one rhythm, and grouping with AI offers to add a key when there is none.

- The open tab stands out in every theme, AMOLED included, and rows light up under the pointer there. Small text on coloured rows, badges and error lines passes the AA contrast in all 20 themes.

- Folder menu: **Open all** says how many tabs it opens, and the header how many are in the archive. The tab menu no longer has a separate Close: **Save & close** and the bin cover both outcomes.

- Search: an entry you saved comes first instead of a bare link to its site, the place is one line shorter with a single workspace, and Tab no longer stops at every result. The switch that turned bookmark access off is gone from the search footer; it stays in Settings → Bookmarks.

- Tracker: four views in the strip. **Compact** is a switch inside Timeline, and time grouping rules moved to Options.

- Tasks: urgent and high tasks carry a flag instead of a second line. The card on the main panel scrolls through all tasks instead of stopping at five.

- Settings in a tab list their sections in a column. Snapshots, refresh and diagnostics sit together under **Maintenance**.

- A calmer, clearer panel. The interface now uses its own font, Inter, everywhere (it silently fell back to the system font), and secondary text in the Petrol theme is easier to read. The chosen tab, filter or view looks the same in every place.

- Tabs: pinned tabs stay at the top while the list scrolls under them, and the task card scrolls away. The number on Tasks counts only what is due today or overdue. Suggestions of what to archive moved from a banner to a small button in the status line. Selecting several entries puts the actions at the bottom, and a click anywhere on a row or a pinned tab ticks it.

- Search: one line of filters, site icons, the place of each result, and archived entries last. Tracker: opens on today and all its views are in one strip. Settings: every section is visible at once. Bookmarks: tools used rarely are behind **⋯**.

- Auto group has four tabs: Rules (now with the rules in use), Group tabs, Duplicates and AI.

- Deleting a day from Tracker → Work asks first.

- Ukrainian: folders are "тека" everywhere, hours and minutes are "год" and "хв", and counts read correctly for every number.

- A task ticked on the main panel shows how long it stays: a ring around its box runs out over five seconds, then the row folds away. Habits work the same way: one that reaches its goal for today leaves the list after the countdown instead of staying crossed out. Another click before that takes the tick back; later you can do it in the full list.

- Settings → Advanced → About: **Support the project** now opens the author's tip page, pay.o-d.dev, in the language of the extension. The button reads **Leave a tip**.

- Settings open in a tab of their own: the button next to × at the top of Settings. The panel stays free, so you see each change there at once and can keep using it. If the tab is already open, the button takes you to it.

- AI agents work undisturbed with Prevent duplicates, Switch to an open copy, Close empty tabs and routing rules turned on. In a tab group an agent opened, pages may repeat, empty tabs stay and rules do not pull tabs out. In turn, a page you open is not swapped for the agent's copy. A group counts as an agent's when its name starts with an emoji or is Claude, with anything in brackets after it; Move to Agents and Move out of Agents in the folder menu correct the guess.

- Pinned tabs fold to one line: click the arrow or the heading above the grid. The panel remembers it, and showing a pinned tab from search opens the grid again.

- Fixed: after closing and starting Chrome, tab groups could come back as new folders at the top of the workspace, beside the folders they belong to, with every tab entered twice. Restored tabs now return to their own entries, also when Chrome reports them closed on its way out, brings them back late, or the workspace removes tabs on close.

- Auto group → Duplicates lists folders repeated at the top by that bug and puts their tabs back into the original folders in one click. No tab closes, links are not doubled, and Undo reverts it. The duplicate cleaner now also prefers the copy in your own folder over one in a top folder Chrome made.

- Opening more than 10 tabs at once (Open all, Open in new window, a selection, a bookmark folder) asks first. Open all on a folder no longer opens tabs in its archived subfolders; open the archived folder itself for those.

- Auto group → Rules and Active rules have Clear tabs without a folder: it closes open tabs and removes saved links that sit in no folder, after showing the list. Pinned tabs, marked entries (notes, name, icon, status, favourite, Keep open) and everything in folders stay, and Undo brings the links back.

- A page you open in the first two minutes after Chrome starts no longer replaces the saved entry of another page on the same site.

- Tabs an AI agent opened and closed itself no longer stay in the Agents section as saved links; they go to Recently removed and their group disappears. A tab the agent took from one of your folders goes back to that folder, and links you saved or marked (notes, status, icon, own name, favourite, Keep open) stay.

- The × on the Agents heading is always visible and clears the whole list: it closes the open agent tabs and removes the links left from tabs closed earlier. Pinned and marked entries stay, and Undo brings the rest back.

- Settings → Behaviour → Closing and cleanup → Tabs closed in Chrome decides what happens when you close a tab in Chrome itself instead of in the panel: as the workspace says (default), Remove, keep saved, or Remove always. Links kept only because an earlier version saved them on close can't be told apart from links you saved, so Remove always is the choice that drops those too. Pinned tabs, marked tabs and tabs closed together with their whole window or with Chrome always stay.

- A Chrome group left empty after its last saved link is removed disappears at once, not at the next click on a tab.

- The sound panel folds to one line that names the player and keeps its play/pause button.

- The task list on the main panel switches between Tasks and Habits at the top, folds to its heading, and has a button that opens the full list. A click anywhere on a row ticks the task or marks the habit. A ticked task stays crossed out for five seconds, and another click takes it back.

- Share with AI agents now includes the work day: when the day started and ended, time worked, lunch and breaks, overtime, day marks and hours per project. Agents see it at the top of `activity_day` and in `activity_days`, also for days with no browser activity. Run `node agent-bridge/install.mjs` again to refresh the bridge's MCP server.

- Work day: a manual timer beside the automatic tracker, so the Work Buddy desktop app is no longer needed. Turn it on in Settings → Work day or in Tracker → Work. Start and end the day from the card at the top of the Tracker view or from the new button in the menu bar; take lunch and breaks, pause one for a call, and see the time worked and the planned finish. Reminders (as Chrome notifications, with an optional sound) ask you to start the day, take lunch, take a break after a stretch of work, come back when a rest is over and finish when the planned hours are done. After the computer was idle or locked you choose whether that time was work, a break or time off. The tracker keeps recording pages exactly as before.

- Tracker → Work shows a month calendar of the hours worked, with vacation, sick leave, public holidays and days off. Days with overtime glow until you take the hours back: type how many hours you take and they come off the oldest days first, or tick a single day. A finished day can be edited or deleted. Below are the week's and the month's totals with hours per project, taken from the tracker's projects and kept after the tracker forgets its history.

- Settings → Work day → Import from Work Buddy reads the desktop app's backup file: days, lunch and breaks, overtime already taken back, hours per project and the schedule. Work days and their settings travel with full backups.

- The search palette (Alt+Shift+K) closes by itself when you switch to another tab. Before, a palette left open in a background tab kept its frame in that page, and other extensions that automate the browser (for example Claude in Chrome) could not take screenshots or run scripts on that tab.

- Settings → Behaviour → Sync with Habit Wall → Leave reminders to Habit Wall stops Side Buddy from showing task and habit notifications while sync is on, since Habit Wall already shows them on Windows. Reminders that come due are still marked as shown, so they do not all ring at once if you turn it off again. Off by default; it applies only while sync is on with a pairing code.

- Activity → Options → Data → Share with AI agents lets coding agents on this computer (Claude Code, Codex, T3 Code) read your activity history by date. Install the agent bridge once with `node agent-bridge/install.mjs`, turn the switch on and allow the permission Chrome asks for. Side Buddy then copies each day to `~/.side-buddy/activity` every minute, and agents ask the bridge's read-only MCP server for a day ("today", "yesterday", a date), the list of days, or when a page was open. Privacy exclusions and address detail apply to the copy, deleted days are removed from it, and nothing goes online. See agent-bridge/README.md.

- Settings → Behaviour → Tasks and habits → Sync with Habit Wall keeps tasks and habits the same in Side Buddy and in Habit Wall, the desktop widget app for Windows. Turn it on, allow the connection when Chrome asks, and paste the pairing code from Habit Wall. It connects only to this computer (127.0.0.1) and syncs every minute and after each change. Habit Wall merges both lists against the last synced one, so a task deleted on one side goes away on the other, and days ticked on either side all stay. Habits to quit made in Habit Wall are kept but not shown in Side Buddy.

- Settings → Behaviour → Tasks and habits → Snooze reminders for sets what the second button on a reminder does: 15 minutes, 30 minutes, 1 hour (as before), 3 hours or until tomorrow. The button is named after the choice. Until tomorrow puts a task off by a day; a habit or a daily reminder simply waits for its next day, so it never rings twice. The choice travels with full backups.

- Settings → Behaviour → Tasks and habits → Rows before scrolling sets how many tasks and habits the list on the main panel shows at once (3 to 20, 8 by default). When there are more, the list scrolls inside instead of pushing the tabs down. The choice travels with full backups.

- Habits can be imported from HabitPixel: Habits → view options → Import from HabitPixel (or the button under New habit when there are no habits yet) reads a HabitPixel export file. Each habit keeps its name, description, colour, icon, category, daily goal, schedule (every day, chosen weekdays or times a week) and reminder time, and every marked day comes along as history. Deleted habits are skipped. Importing the same file again adds only the days that are new, so marks made in Side Buddy are never overwritten.

- The Tasks list on the main panel names the project of each task (with its colour dot), so you can tell which project a task belongs to without opening the Tasks view. Tasks filed in the open workspace itself show no name.

- The Tasks list on the main panel has a microphone and a + button: dictate a task or add one with the full editor without leaving the tabs. The heading with these buttons stays even when there is nothing to do.

- Tabs in a folder keep the order you gave them. Before, a tab that went to sleep and woke up, or a tab closing anywhere else in the window, could shuffle open tabs into Chrome's tab strip order (a woken tab often jumped to the end of its folder). Now only a tab you drag yourself in Chrome's tab strip moves in the tree, and only that tab.

- The Side Buddy button that opens Settings now has a small gear in its corner, so it is clear that it opens Settings.

- Group tabs proposes only real changes. A tab that is already in the folder Gemini picked is not listed again, and a group with nothing to move is dropped. A "new" folder whose name already exists in that place is treated as that existing folder. Each group says what applying it does: "Moves N tabs into this existing folder" or "Creates this folder and moves N tabs into it". Gemini now also sees each folder's rules and is asked to prefer existing folders.

- Rules are marked New rule, Already exists or Repeats a rule this folder has, both in Rules → Suggest rules with AI and in the rules of each proposed group. Only new rules can be ticked and added; repeats are shown for clarity and never added twice.

- Auto grouping → Rules has a Suggest rules with AI button: Gemini reads your folders and the titles and addresses of their tabs and proposes domain or address rules for each folder. A rule is listed only if it matches tabs of its own folder and none filed in another folder; it shows how many loose tabs it would bring in and why Gemini suggested it. Tick the ones you want and add them with the same button as the local suggestions.

- AI grouping leaves pinned tabs out: they stay in the pin bar instead of being moved into a folder. It also never puts tabs into a folder named after their workspace; tabs that fit no topic stay where they are. A pinned copy still counts as the copy that stays when grouping removes duplicates.

- Duplicates moved from Settings to the Auto grouping window (the ✨ button), next to Rules, Active rules and Group tabs, so everything that tidies the tree is in one place.

- Duplicates finds every copy of an address in one scan: open tabs and saved links together, in all workspaces by default (pick one workspace to narrow it). There are no Open/Saved modes any more.

- The scan picks the best copy of each address to keep: a pinned copy first, then one in a folder, then one in a workspace other than Inbox, then one in Inbox; it is marked "Best copy". Every other plain copy is ticked for removal right away. Of two pinned copies of the same address, one may go.

- Each copy has one checkbox, and a click anywhere on the copy ticks or unticks it: ticked copies are removed, the rest stay, and every row says "Stays" or "Will be removed". "Keep only this one" ticks all other copies of that address. The last copy that stays cannot be ticked, and protected copies (active, pinned, playing audio, essential, kept open, holding nested items) say why. Removed open tabs close, and every removed copy, open or saved, goes to Recently removed with its notes and settings.

- Settings → Behaviour → Prevent duplicates now says which copies it leaves on purpose: Chrome's Duplicate, a middle click on Reload, and Duplicate in the panel.

- Close empty tabs (Settings → Behaviour → Opening pages and duplicates, on by default): about:blank tabs in the background close after a few seconds, and each window keeps only one New Tab page. The tab you are viewing, pinned tabs, pages still loading and tabs Chrome restores at startup are left alone. A closed blank tab no longer leaves a saved "New tab" link in the tree.

- Without bookmark access the menu bar has no Bookmarks view; turn access on in Settings → Bookmarks to bring it back. The Tasks drawing in Settings → Behaviour and its icon list follow the same rule.

- New Settings → Workspaces page. Add workspaces with a name and colour, rename and recolour them, reorder them by dragging or with the arrows, and show any of them in the panel. Each row says how many folders, tabs and open tabs it holds. The workspace menu in the panel has a Manage workspaces button that opens this page.

- Delete or merge workspaces: choose where a workspace's folders and tabs go (into any other workspace) or delete them with it. Keep a single workspace merges every other workspace into Inbox in one step. Inbox is the main workspace and always stays. Undo brings removed workspaces back.

- The panel remembers the workspace you used last. Before, reopening the panel jumped to the workspace of the active Chrome tab, usually Inbox. Open the panel in can also be set to always open one chosen workspace.

- New tabs join the current workspace: a new tab opened outside any folder lands in the workspace shown in the panel instead of Inbox. Turn it off in Settings → Workspaces to keep the old behaviour.

- Follow the active tab to other workspaces (Settings → Workspaces, off by default): when on, switching to a Chrome tab saved in another workspace switches the panel to that workspace, as before.

- Settings → Behaviour drawings use the panel's real icons. Always show Close button shows the Save & close and Close icons on a tab row and the ring that fills while you hold Save & close; Tasks and habits shows the real menu bar. A "What the icons mean" list under them names each icon.

- Settings → Behaviour → Volume bar has a chart of how loud each point of the bar is in Linear, Custom and Perceptual; point at it to read all three at that spot.

- Sleep unused tabs can now wait 8 hours or 1 day.

- Settings → Behaviour is sorted into sections you open like an accordion: Tree and folders, Opening pages and duplicates, Closing and cleanup, AI agent tabs, Tasks and habits, Sound and media, Keyboard shortcuts. Each section header says how many of its settings are on. Every setting now shows what it does when off and when on, side by side, most of them with a small drawing of the panel; the card that matches your current choice is outlined. No more "Learn more" to click.

- Settings → Appearance: Menu position comes right after Language, with a drawing of the panel for Top and Bottom.

- Settings → Statuses: drag a status by its handle to reorder it. The arrows still work.

- Settings → AI saves as you go: no Save button. Undo changes goes back to what was set when you opened the page, Reset to defaults restores the default model and recap language and keeps the key. The key field has buttons to show or hide the key and to copy it. If Chrome has not yet allowed access to Gemini, an Allow button says so.

- Settings → Tracker looks like the other settings pages (filled cards instead of outlines), and Pause when idle after explains what it does: no mouse or keyboard for that long stops the clock until you are back.

- Settings → Data explains what the workspace JSON export holds and what importing it does. Settings → About lists the author's other extensions, starting with Fix Errors AI.

- Work Buddy sync is removed from the extension, with its settings page, the Tracker shortcut to it and its access to Convex sites. Updating deletes its stored connection, write key and daily alarm.

- Tabs opened from a pin: a page another app opens (a link in a chat or mail app, for example) no longer lands in the folder of the pin you happened to be looking at. Chrome names the active tab as the opener of such pages; with Tracker → Detailed paths on, only a page the pin really opened (a link or a pop-up) joins its folder, and the rest go to the Inbox. Without that permission the folder works as before. A pin folder whose tabs were all pinned too now goes away instead of staying in the list as an empty folder; those pins keep their tiles.

- Right-click the menu bar (Tabs, Bookmarks, Tracker, Tasks, search, settings) to move it to the top or the bottom of the panel, without going to Settings. The choice is the same one as in Settings → Appearance → Menu position. Search fields in the bar keep their usual copy and paste menu.

- Pinned tabs: press and hold an open tile for a second to save & close it, without going through the menu. A plain click still switches to the tab: the hold shows nothing for the first moment, then a ring fills over the tile and the tab closes when it is full. Letting go early, moving the pointer or right-clicking cancels it. Tabs marked Keep open are left alone.

- A folder whose tabs were grouped in Chrome no longer splits in two after a browser restart. Chrome brings some tabs back before they have an address; such a tab used to get a new entry, and the group then got a second folder at the top of the workspace holding only the open tabs. Now the tab returns to its own entry once its address arrives, the group stays in its folder, and entries of tabs still being restored are not closed meanwhile.

- Folders can be merged. In a folder's details, Merge into moves everything inside it (tabs, saved links, subfolders) to the end of another folder and removes the emptied one. Open tabs join the other folder's Chrome group, and its routing rules, notes, status and icon carry over. Undo splits them again.

- Settings → Appearance → Menu position puts the bar with Tabs, Bookmarks, Tracker, Tasks, search and settings at the top or the bottom of the panel. Bottom stays the default; the choice is kept in full backups.

- Search works like the address bar. Paste or type an address and press Enter to open it; a tab that already shows that address is brought forward instead. Start typing a site's name ("git" for github.com) and the site is offered first, above folders and tabs, taken from your open tabs, saved links and bookmarks. With Tasks on, a pasted link can become a task that carries the link (Ctrl+Enter). The list is split into Go to, Results and Actions, and the keys are shown under it.

- The project is now called Side Buddy Manager. The links in Settings → About (repository, issues, privacy, changelog) point to the renamed GitHub repository, github.com/SanekxArcs/side-buddy-manager. Old links keep working because GitHub redirects them.

- Guide: the panel now explains itself in pictures. A newcomer sees a card that opens a short introduction to what the extension is for: the whole nested project tree stays in the panel while the tabs themselves are closed and open again on a click. Every view (Tabs, Bookmarks, Tracker, Tasks) has a **?** button at the top that opens its own step-by-step guide, where each numbered mark on the drawing has its line in the list below, covering the top rows, the tree, pins, menus, search and the bottom bar. The guide follows the interface language, theme and accent.

- Pinned tabs: reopening a window while Chrome was still running no longer doubles every pinned tile. Each pinned tab that comes back rejoins its saved pin and keeps its place in the grid. Tiles already doubled this way are joined again on their own; a pin that really is open in two tabs still shows twice until you close one.

- Habits: today is easy to spot in the grid again. Its square has a bright ring, even on days the habit expects (their outline used to hide it), and today's weekday is named and highlighted beside the grid.

- Habits: days a habit's schedule leaves out are hatched across the whole grid, past and ahead, so the days it asks for stand out as solid squares. A day off the schedule can still be ticked; it then shows the habit's colour with the hatch over it. A skipped day now shows a dash, so it is not confused with a day off.

- Habits: every card is washed in its habit's colour, with a soft gradient and a ring of the same hue. Empty squares and the numbers beside the grid take that colour too, so cards no longer all look plain black. Turn it off in View options → Cards.

- Habits: a times-a-week habit can start its week on any day, e.g. Thursday to Thursday. Doing it once in that week counts, and it asks again only from the next Thursday. Pick the day under Schedule → Each week starts on.
- Habit cards show when the habit is expected: "0 of 1 · by Wed", "1 of 1 · again from Thu", or "Mon, Wed, Fri · Next: Mon". The grid outlines days still expected, tints the rest of a week or month that is already done, and marks a week that passed without it as missed.

- Tracker and Tasks: a long list no longer shows two scrollbars. Only the list scrolls; the panel itself stays put.

- Tracker: every menu (Group by, Match, Options) opens below its button, like Working on. Each Working on folder shows its own time, so the list adds up.
- Map: two line styles, both in the legend. A page opened from a new tab draws as a link.
- Keyboard: focus stays put when you go to Today, step onto today, open or close the recap preview, or open Options from the Map. The recap buttons are as tall as the other main buttons.

- Tracker Compact: every duration ends on one right edge, and the arrow sits right after "n visits". Page titles in one-visit rows are as readable as other links.
- Keyboard: moving a rule to the top keeps focus on that rule, and deleting a day moves focus to the date.
- Map: the solid line is "link". Lines from New tab are plain grey. Rules say where to find them: Links → Group by: My rules.

- Tracker Compact: every site starts on the same line, with the expand arrow on the right for sites with several visits. The page title is the link, never the site name, and expanded visits are two lines like Timeline.
- Buttons in Options and the Rules form are as tall as the fields beside them. Screen readers hear every Tracker list as a list.
- Map: "In the background" and Paths use the same text size as the other lists, and the legend shows "played sound" only when the map draws it.

- Tracker: a Compact site with one visit is a plain row (site, time, title) with nothing to expand. In Links and Compact the page title is the link, as in Timeline.
- Timeline rows use the same inset as every other list. "Delete day…" is quiet until hovered or focused.
- Map: "In the background" and Paths rows share the list inset, the active path is announced, and focused nodes get a heavier ring.

- Tracker: the view switcher stays in the same place when Rules or Options opens, and it scrolls instead of wrapping when labels are long.
- Expanding a site with one visit or link no longer repeats its time. All lists share one inset and one text column.
- Every delete confirm looks the same and starts on Cancel, and focus returns to where you were. "Delete all activity" is a row in Options → Data.
- Group by reads "Group by Domain / My rules / Folder / Each link". An empty day no longer shows "0m". A recap that is out of date says "Covers up to 7:42 PM".
- Clicking the date opens the calendar, and the Map replay slider announces the time.

- Tracker: Export, Copy as text and Delete day now sit under the day they act on, and Copy follows the selected day. Options keeps only settings for every day.
- The recording status moved onto the date row, so the day header is one row shorter.
- Compact rows read like Timeline: site, then its time range underneath.
- Working on: folder times line up on the right of the menu.
- Section headings outrank list rows, keyboard focus is no longer cut off inside lists, and Map's background sites and paths use the same list style as the rest.

- Tracker options: Recording and Privacy now share one row layout. "Copy today as text" moved into Data next to "Export this day", and the delete buttons name the day.
- While Rules or Options is open, the day header steps aside, since those settings apply to every day.
- Times read "7:58 – 8:02 PM". Compact now groups each run of visits to the same site. The date field keeps a steady width.
- Time rules: the switch sits on the right, like other settings, and the form says "Name" and "Add rule".
- Screen readers hear the day total, setting notes describe their controls, and visit titles are no longer headings.

- Tracker: one view switcher where only one pill is active; Rules and Options close back to the view you were on.
- Tracker: Links, Timeline and Compact share one clean list style; times show hours and minutes, and Compact lists the newest visits first.
- Tracker: the day header is simpler. A "Today" button appears only on past days, recording status shows only for today, and counts read "1 link" / "12 links".
- Tracker: the day recap is a plain section with Summarize/Regenerate and Copy as text. The preview asks "Send this to Gemini?" and keeps the full data behind a disclosure.
- Tracker options are grouped into Recording, Privacy and Data. Every control has a label, excluded domains save when you leave the field, and the delete confirmations name what they remove.
- Time rules: a cleaner list with move-up and an inline delete confirmation, plus a labelled "New rule" form.

- Bookmarks: Save page lines up with every other tool; Filing history rows say "Bookmark filed", and its empty state tells you to turn filing on when it is off.
- Save page's "Move here" can be undone; "Open N bookmarks" confirms how many tabs opened; the AI-sort review's Apply button is primary; the Snapshots storage note follows the list.

- Bookmarks: one left edge across every tool; Site check actions sit on the same line in every row.
- Multi-selection menu reads "Open 3 bookmarks" (hidden for folders-only) and "Delete"; "Opened 1 tab"; the folder menu says "Open all"; one "You can undo right after." everywhere.

- Bookmarks tree: keyboard focus stays in place after select-mode exit, bulk Move/Delete and deletes, and the select bar uses plain text buttons.
- Site check rows always show status on the line under the link, with any hint below it; "Recheck 1 problem" and other one-item counts read right.
- AI sort without a key shows only the key prompt, in the same callout layout as Save page.

- Bookmarks: select mode can always be left from its bar; delete confirms and counts read right for one item ("Delete 1 copy", "1 match", "Its 5 bookmarks go too").
- Site check: rows show the link and the folder name with at most one cut; after a bulk delete, focus lands on Select all or the filter; the delete confirm names the bookmark.
- Filing history, Duplicates and Site check share one header and row-action style; page descriptions line up with their button.

- Bookmarks view, council round 3: Site check rows show the checked link first (the folder path gives way when space is short). Status badges and actions share a line on wider panels, the home icon lost its duplicate status dot, and Select all sits on the filter row.
- Delete confirms in the tree name what goes: "Delete “Mail”?", "Delete folder “Work”?" with how many bookmarks go with it, or "Delete 3 bookmarks and 1 folder?". In select mode the × ends selecting.
- Duplicates: "Keep oldest of each" sits next to the page description, and the matching rule shows only when there is more than one kind to tell apart.
- Filing history: shorter "Automatic filing is off" note, "Undone" uses the same quiet tag as "Oldest", Undo lines up with the row edge, and the "not sorted" message points to Save page and the Gemini key. Edit-sheet labels match the other forms.
- Keyboard focus in Site check survives more paths: after deleting the selection, when a check can't start offline, and when a check finishes.

- Bookmarks view, council round 2: filters that wrap are separate chips, and a filter with only one choice is hidden. Site check filters to Problems, Alive and Not checked (each row's badges already say whether the page or the whole site failed). The list bar shows the count with Select all, and a short hint appears only for slow or redirected pages.
- Duplicates: the oldest copy is labelled "Oldest", so "Keep only this" on it means keep the oldest. The per-group "Keep oldest" button is gone, and the bulk confirm reads "Keep the oldest copy of each page?".
- Tree rows show only Open and the menu on hover. Page snapshots and AI sort sit in their own menu group. "Select all" in the tree matches Site check.
- AI sort without a Gemini key shows one message and one "Add Gemini key" button. Save page uses the same neutral hint, with the button under the text.
- Keyboard focus stays put when Site check swaps Select all for Delete, and moves to Stop when a check starts. Filing history rows are a proper list again, with dividers.

- Bookmarks view, council round 1: the tools now share one page layout. The title lives in the tool switcher, a short description sits on top, and the "How it works" notes fold into a quiet disclosure.
- Bookmark tree: while selecting, rows show only checkboxes. The filter count covers bookmarks only. Menus are grouped as open, edit and delete, and "Collapse all / Expand all" lives in the folder menu. The Save button in the edit sheet turns on only after you change something.
- Site check: one "Check again" menu (recheck problems, check new links, check all links), "Checked 5 min ago" with the exact time on hover, and empty filters hidden. Delete works on the selected rows. Timed-out pages say they may just be slow.
- Duplicates: rows fit on one line. "Keep oldest in all" sits next to the exact-match list, and Ask AI is an icon.
- Filing history and Snapshots: relative times, an "Undone" badge, the explainer shown only while the list is empty, and clearer empty text. Save page: a shorter intro, and the AI hint says "Add Gemini key".

- Saved-address editor: a Save with nothing to save now looks off (outline, muted text), the same as the disabled Move button in select mode. It turns mint once the address changes.

- Item menu: rows that scroll under the title fade out instead of being cut off, the same as at the footer.
- Saved-address editor: the editing state shows only the field, Cancel and Save. Save stays off until the address changes. Field and buttons are on the section's 8px rhythm.

- Item menu: the saved-address editor works from the keyboard. Enter saves, Esc closes only the editor, and focus goes back to "Edit saved address" afterwards. While you edit, the section shows only the field with Cancel and Save.
- Item menu: stacked field rows (Status, Move to, On close) are 8px apart, the same spacing as every section.

- Item menu: you now edit the saved address with an "Edit saved address" action in the same column as the other saved-address actions. It opens the address field in place, with Cancel and Save. This replaces the bordered "Edit saved home" box, its native triangle and checkbox, and the duplicate "Use current page as home" button.

- Item menu: when a tab is at its saved address, the section shows only "At saved address" and Forget. "Update saved address" now uses the same wording as the other actions, and its tooltip says what it does.
- Pinned grid, select mode: the round checks sit 4px inside the tile, clear of its rounded border.

- Item menu: when the tab is already at its saved address, the section says "At saved address" and hides "Go to saved address", which would do nothing there.
- Item menu: the saved-address actions sit on one 4px rhythm, and Forget uses an eraser icon.
- Tabs tree: row highlights start 8px from the panel edge, in line with the cards above them.

- Pinned grid, edit mode: each tile has one dashed outline, the same size as empty cells.
- Item menu: everything about the saved address (go to, update, forget) is in its section; the footer fade appears only while the menu scrolls.
- Header: sound controls grow to the left, so pause stays under the pointer; volume bars line up with the tab icons.

- Move to: even spacing around every slash in the path.
- Pinned grid: the selection check is a small circle in the tile corner, clear of the icon; edit handles have larger hit areas in roomy grids, and small grids' hint says to hover a tile.
- Item menu: folders delete from the same trash icon as tabs.
- Tabs: the tree fades at an edge only while rows continue past it.

- Tabs: titles and status pills no longer clip the bottoms of g, y and p.
- Select mode: pin checks sit inside the tile and stay faint until hover; the selection card's heading, field text and actions share one left edge; Move looks inactive until a folder is chosen.
- Item menu: player controls now sit under the title; Custom name and Icon or emoji use the same label column as Move to and Color; the saved address appears once, and "Forget saved address" is a proper action.
- Move to: a workspace shows its name alone; long paths shorten from the start, so the nearest parent stays readable.

- Tabs, select mode: tab and folder rows shift by the same amount; checked pins get a primary ring; the bulk actions line up with the card heading, and Remove/Delete turn red only on hover.
- Move-to field: the folder's own name never gets cut; its parent path shortens first.
- Item menu: fields share one label column, so every control starts at the same edge; the status settings button now follows the status select; the saved address shows the address itself; "Save address" has its own icon; the emoji field says "Type an emoji"; the footer fades into the list above it.
- Pinned grid: handles stay quiet in grids with 10+ columns at any width; the grid settings copy no longer mentions extra rows.

- Tabs view, council round 1: the pinned grid in edit mode shows exactly the rows you set (no spare empty row); in narrow grids (many columns) tiles keep small rounded corners and the unpin/resize handles show only on the tile you point at or focus; larger column/row steppers.
- Select mode has one card at the top: "N selected", Select visible and Clear, then Move (choose a folder first, "Move to…") and the bulk actions. The bottom selection bar is gone, row buttons step aside while selecting, and checkboxes follow the theme.
- Item menu: "Close tab" reads like the other actions and turns red on hover; "Switch to tab"/"Open link" without the arrow; Save & close uses the close-to-saved icon and Save address the home icon; folder line reads "5 tabs · 2 open"; colour names are capitalised.
- Playing sound panel keeps 8px from the panel edge and names a workspace only for sound playing in another one.

## 0.8.66 — 2026-11-13

- **Task editor and dictation:** the _Notes_ and _Heard_ boxes now share the other fields' border, fill and focus ring, so they no longer look sunken.
- **Tasks in the tabs view:** every row in the card is the same height, so the rhythm stays even where the habits start.

## 0.8.65 — 2026-11-13

- **Tasks in the tabs view:** below the pinned tabs, the card has the same space above and below it. A deadline with a reminder shows the bell in its chip, as it does in the Tasks list.
- **Task editor:** the greyed-out _Time_ field explains that a deadline comes first.

## 0.8.64 — 2026-11-13

- **Task list:** inside _Today_, a task's chip shows just the time, because the heading already says Today. Tasks without a time have no chip. The check ring now carries the priority colour on its own, and the word _High_ or _Urgent_ is plain text, so it no longer blends into the date chip.
- **Dictate a task:** a reminder reads the same as in the task editor (_1 hour before_, not _1 h before_). In Ukrainian and Polish, the footer wraps instead of pushing _Create_ out of the dialog. The missing-project note uses the field corners and a lighter button.
- **Tasks in the tabs view:** _Show more_ has a full 24 px tap target.

## 0.8.63 — 2026-11-13

- **Dictate a task:** while it listens, the footer spans the full dialog again, with _Done_ on the field edge. _High_ and _Urgent_ show in their colour, like in the task list.
- **Task list:** only _High_ and _Urgent_ tasks get a coloured check ring, matching the words shown next to them.
- **Task editor:** _Deadline_ and _Time_ split the row in half, like _Reminder_ and _Priority_ below them. Clearing the deadline is a small × on the _Deadline_ label row.
- **Tasks in the tabs view:** the arrow lines up with the dates below it, and _Show more_ is easier to hit.

## 0.8.62 — 2026-11-13

- **Task editor:** typed values (dates, times, notes) are regular weight, so they no longer look like labels, and every field's text starts at the same inset. The _Colour_ field is gone from tasks because it had no effect. _Clear_ now sits on the _Deadline_ label row, so the form no longer jumps when you set a date.
- **Task list:** the bell for a reminder sits inside the deadline chip. Only _High_ and _Urgent_ are spelled out, because the check ring already shows the priority. Only today's tasks get an amber chip; later dates are neutral. The _Tasks_ tab no longer shows a count, since each group counts itself.
- **Dictate a task:** what was understood (deadline, reminder, priority) appears right under the task name, styled like a task row. A missing project fits on one line with a _Create project_ button. The footer matches the task editor's and has a labelled _Say it again_ button.
- **Tasks in the tabs view:** the card's heading matches _Pinned tabs_ and has an arrow that opens the Tasks view. _Show more_ sits under the tasks it reveals. Titles share one left edge, and the gaps above and below the card are even.

## 0.8.61 — 2026-11-13

- **Drop-down menus:** when you move through the options with the arrow keys, the highlighted one now has the same focus outline as other controls. In the AMOLED theme you could barely see it before.
- **Habit editor:** in a step-by-step goal, the helper text, the step numbers and _Add a step_ share one left edge.

## 0.8.60 — 2026-11-13

- **Category chips:** the keyboard focus ring shows in full. When Tab scrolls the row, the focused chip stops clear of the faded edge.
- **Habit editor:** _Delete_ sits exactly on the field edge, and the weekday buttons are the same size as the other chips.

## 0.8.59 — 2026-11-12

- **Keyboard focus you can see:** buttons, switches and drop-down menus now show the same focus ring as every other control when you move with Tab. Before, they showed none.
- **Tiles:** the numbers beside the grid run to the card's right edge again, in line with the info bar and the tick.
- **Grid cards:** the day grid is centred in its card.
- **Habit editor:** _Delete_ lines up with the edge of the fields.
- With no habit matching the filters, the list just says “No habits match.”

## 0.8.58 — 2026-11-12

- **Streak units everywhere:** a weekly or monthly habit's streak and best run read “1 wk” or “2 mo” in the info bar too, not only beside the grid. Only the flame is orange; the number stays plain.
- **Switches you can read:** a switched-on toggle shows a dark knob on the mint track in dark themes, so on and off are easy to tell apart.
- **View options:** the scrollbar is visible against the popover, so it's clear there is more below.
- **Grid cards:** titles get more room, so fewer of them wrap. In Tiles the numbers column no longer stretches into wide empty blocks.
- **Habit editor:** the _Part of the day_ buttons are the same height as the other chips.

## 0.8.57 — 2026-11-12

- **Honest “% done” for weekly and monthly habits:** a week that beats its target no longer makes up for a week that missed it, so “Done” and “% done” agree with the streak and the grid.
- **Streaks say their unit:** weekly and monthly runs read “3 wk” or “2 mo” beside the grid, so they aren't read as days. The tooltip for a monthly streak now says “Months in a row”.
- **Even cards:** in Tiles the numbers column runs to the card's right edge. In Grid, a two-line title is the same height as the tick, so every info bar in a row lines up.
- **One name per number:** the editor's info-bar choices read “% done” and “Best”, the same words the habit shows.
- **Habit editor:** the colour palette lines up with the edges of the fields, and the close button lines up with the title.
- **View options:** a taller fade and a thin scrollbar show there is more to scroll, even in a narrow panel. _Order_ and _Show_ line up with the other rows.
- Screen readers announce the picked day with its date (“Today, Thu 12”), and the welcome text wraps evenly.

## 0.8.56 — 2026-11-12

- **Clearer ticks:** a habit that isn't done yet shows an empty ring, like a task's checkbox, so "+" only ever means "add". Every tick sits in a fixed-width place, so the **⋯** buttons form one straight column.
- **Plainer info bars:** the rate reads “83% done”, Monday to Friday reads “Weekdays” (and Saturday plus Sunday “Weekends”), and “Every day” is no longer repeated on each habit.
- **Tidier cards:** in Tiles the numbers sit right beside the grid. In Grid, titles wrap evenly and the day grids line up across a row.
- **One look for “selected”:** the Tasks/Habits tab, category chips, the day row and every segmented control use the same mint outline. Screen readers now hear them as toggle buttons, so they no longer promise arrow keys that don't work.
- **View options:** _Show the past week to tick earlier days_ moved to _Above the habits_, next to the other rows shown there.
- **Habit editor:** 23 colours in three even rows, with bigger shade buttons. Each part of the day keeps its icon. The _Schedule_ value reads as a value, not as a label. Empty dates are muted like the empty time. _Delete_ stays quiet until you point at it. _More options_ keeps its name when opened.

## 0.8.55 — 2026-11-12

- **Even tick buttons:** an amount habit's button shows just the count (“5/8”), and the unit moves to its tooltip. Every row's **⋯** and tick now line up, and grid card titles no longer wrap.
- **No repeated numbers:** when the streak, best run and share done sit beside a short grid, the info bar leaves them out. The tiles beside the grid stay narrow at any width.
- **Picked day is outlined:** with the past-week row on, the grid outlines the day the tick buttons will mark, instead of today.
- **View options, regrouped:** _View_ (layout, tick button), then _Day grid_, which now holds _Days shown_ (30, 60, 90, 180, 365) and the hint on clicking and skipping squares. _Order_ and _Show_ appear here only while their controls are hidden from above the habits, so each setting has one place.
- **Habit editor:** a new habit starts with a colour already chosen. Picking a shade keeps the strip and the chosen swatch where they are. Part of the day is an even 2×2 set of buttons. The palette spans the full width. A missing name is flagged right under the name field.
- Small text in the day grid is now at least 10px, the tab counts are easier to read, and the **⋯** menu shows a clear keyboard focus.

## 0.8.54 — 2026-11-12

- **Cleaner habits:** each habit shows its icon, its title (click it to edit), a **⋯** menu (_Skip this day_, _One less_, _Edit_) and the tick button, always last and the same size. The pencil, skip and minus buttons are gone.
- **Info bar never cut mid-word:** items sit in one line separated by dots, and whatever doesn't fit is hidden whole. Weekly and monthly goals read “1 of 3 this week”. The part of the day and the category are hidden when the habits are already grouped by them.
- **Simpler header:** the layout and the period moved into the view options. The Habits tab shows today's progress as “◔ 2/6”. With no habits, a short welcome with a _New habit_ button replaces the empty grid.
- **View options:** shorter, plainer labels, a clear highlight on the chosen layout, period and tick style, and the panel fits the screen and scrolls.
- **Habit editor:** one _Icon_ button for emoji, a picture or none. _Save_ and _Cancel_ stay pinned at the bottom. _Project_ and _Notes_ moved under _More options_. _Any time_ is now a part-of-the-day chip, chosen chips show a check, and the countdown is a switch.
- The category chips fade at the edge when more are hidden, and the grid shows two columns in a narrow panel.

## 0.8.53 — 2026-11-12

- **Three habit layouts:** _Tiles_ (one habit per row with its full day grid), _Grid_ (compact cards side by side, showing as many recent weeks as fit) and _List_ (one line per habit, no grid). The button beside _Period_ switches between them.
- **Habit view options:** the sliders button next to it opens the settings for the Habits view. You can choose:
  - the tick button: circle, square or classic, and on the left for left-handed use;
  - weekday and month labels, faint squares before a habit starts, and the numbers beside a short grid;
  - a tinted info bar in the habit's colour, with icons for schedule, reminder, part of the day and category;
  - search, sorting (oldest first, by name, by streak, waiting first) and a filter (all, due today, not done yet, this part of the day) above the habits;
  - category chips, and sections by part of the day or by category;
  - a ring with today's progress, and a row of the last seven days for marking earlier days;
  - when the morning, afternoon and evening begin, and your list of categories.
- **Richer habit editor:**
  - **Goal:** done once, an amount (with a unit, how much one tick adds, and an optional countdown of what is left), or named steps ticked one after another.
  - **Schedule:** every day, chosen days, times a week, times a month, or every few days, with a preview of the next days it asks for.
  - **Category and part of the day:** picked as chips, and a new category can be added right in the editor.
  - **Reminder:** shows when it next rings.
  - **Under _More options_:** start and end dates, your own reminder text, and which numbers the info bar shows (streak, success rate, times done, best streak, last done).
- **24 colours and a custom one:** tasks and habits can use 15 more colours besides the panel's nine, any colour from the picker, and lighter or darker shades of it.
- The habit view settings and categories travel with a full backup. Restoring an older file keeps this device's settings.

## 0.8.52 — 2026-11-12

- **Tasks above the tabs no longer push the tabs away:** the list is at most 40% of the panel's height and scrolls inside itself, so with _Show more_ open and many tasks the tabs, _New tab_ and _New folder_ stay in view. _Show more_ / _Show less_ is now the last line of the list, below the habits, and always visible.
- **Whole row highlighted in search:** on tasks and habits the highlight now covers the checkbox as well and follows the pointer onto it, so the highlighted row is always the one a click completes. Titles line up across tasks, tabs and folders, and the _Suggested by AI_ heading no longer squeezes the first suggested row.
- **Time fields show AM/PM:** in the task editor the deadline time and the one-off reminder time are wide enough for a 12-hour value; before, “11:30 PM” was cut to “11:30 P”.
- **Readable deadline badges:** the overdue, today and soon badges on tasks use darker text in light themes (contrast up from about 3:1 to about 8:1).

## 0.8.51 — 2026-11-12

- **Item menu rearranged:** the title and the closing actions stay in view while the middle of the menu scrolls. What you do with a tab or folder — open, pin, add a task, duplicate, sleep, update or go to the saved address, move to a window — is now at the top, two buttons to a row. Favorite is a star beside the title; Keep open, Never sleep and Automatic routing are buttons that light up when on. Notes are the last section.
- **Remove in one step:** Remove is always in the closing bar, next to Save & close and Close. On an open tab it closes the tab and removes its entry at once, so an open pinned tab no longer has to be closed first. Actions that do not apply stay in place, switched off; a tab that is kept open has all three off.
- **Pinned tile size with − and +:** the tile's columns and rows are changed with the same steppers as the grid's own size.
- **Drag between the tree and the pinned grid:** drop a tab or folder from the tree on a cell of the pinned grid and it is pinned there; drop a pinned tile into the tree and it is unpinned and lands where you dropped it. The grid needs at least one pin to drop onto.
- Dragging stays on target when the pinned grid opens its spare rows and the tree below shifts.

## 0.8.50 — 2026-11-12

- **Tasks above the tabs, with their dates:** the list above the tabs now shows the open tasks of the workspace, not only the overdue and today's: each with its date, the nearest first, tasks without a date last. Five are listed, never fewer than everything due today; _Show more_ opens the rest. Habits waiting for today stay below them.
- **Tasks and habits in search:** the search opened by the shortcut on any page (and the one in the panel) has **Tasks** and **Habits** lists beside Tabs and Bookmarks, and finds them in _All_ too. A task can be completed and a habit ticked right in the list; Enter opens the task in the panel's editor.
- **Add a task or a habit from any page:** type a name in the search and press **Ctrl+Enter**, pick _Add task “…”_ / _Add habit “…”_ in the results, or press **+ Task** / **+ Habit** beside the filters. With nothing typed, those buttons open the list to type into.
- **Search by voice:** the microphone in the search box records a phrase, stops on a pause and searches for what Gemini heard, across tabs, folders, bookmarks, tasks and habits. Site names come back in Latin letters whatever language they were said in; the rest stays in the language spoken, with _Dictation language_ as the hint. It needs the Gemini key that AI search uses. On a web page the recording runs in an extension page of its own, so sites are never asked for the microphone (new `offscreen` permission, no warning).

## 0.8.49 — 2026-11-12

- **Project lists you can search:** wherever a workspace or folder is chosen — a task's project, the Tasks filter, _Create in_, _Move to_ and moving a selection — the list now opens with a search box: type the first letters and press Enter. The list is ordered so it can be scanned: workspaces first, then folders of the first level, of the second, and so on, each level by name.
- **Custom reminders for tasks:** _Reminder → Custom…_ sets a reminder of its own, apart from the deadline: once on a chosen day and time, every day, or on chosen weekdays, repeating until the task is done. It works for tasks without a deadline too, and the task shows when it rings.
- **Habit cards use their width:** the squares of a short range grow to fill the card, and where 30 or 60 days still leave room, the habit's streak, best run and done days sit beside the grid. Today's ring and a hovered square are no longer cut off at the edge of a scrolling grid.
- **Dictation language:** _Settings → Behaviour → Dictation language_ chooses English, Ukrainian or Polish for dictating tasks, independent of the language of the interface. The listening window says which language it hears.
- **Bottom bar:** Auto group is an icon now, so four views and the tools fit in a narrow panel.

## 0.8.48 — 2026-11-12

- **Tasks and habits (optional):** turn on _Settings → Behaviour → Tasks and habits_ and a Tasks view appears next to Tabs, Bookmarks and Tracker. Off by default; turning it off hides everything and keeps your tasks.
- **Tasks:** type a task and press Enter, or use + for the full form: project (a workspace, a folder or a tab — or none), deadline with a time, reminder, priority, repeat, colour, notes and linked pages. Tasks are grouped into Overdue, Today, Upcoming, No deadline and Completed, and deadlines change colour as they get close. A repeating task moves to its next date when you complete it. Folders show how many open tasks they hold, in red when one is overdue, and _Add task_ in a folder's or tab's menu files a task under it (a tab's task keeps a link to the page).
- **Reminders:** a reminder is a Chrome notification with **Done** and **Snooze 1 hour** buttons. Chrome asks for the notification permission the first time you set one.
- **Habits:** something you tick off day by day, every day, on chosen weekdays or a number of times a week, with an optional daily amount (8 glasses) and a time to be reminded. Each habit has a GitHub-style grid, Monday at the top, for the last 30, 60, 90, 180 days or a year; a range wider than the panel scrolls sideways. Click a square to mark a past day, right-click to skip a day without breaking the streak.
- **Today's tasks in the tabs view:** _Settings → Behaviour → Today's tasks in the tabs view_ lists overdue and due-today tasks of the open workspace and habits not yet ticked, before or after the pinned tabs.
- **Your own icons:** give a task or habit an emoji or upload a picture.
- **Dictate a task:** the microphone button in the Tasks view listens, shows your words as you speak and asks Gemini (your key from AI settings) to sort them into project, task, deadline, reminder, priority and repeat. Say the project first, then the task, then the deadline. Gemini sees your workspaces and folders and picks the closest one even when the name is said imprecisely; when nothing fits, the task is left without a project and you can create that project in one click. You check the result before the task is created. The first time, a small window asks for the microphone, because Chrome cannot ask inside the side panel.
- **Backup:** full backups include tasks, habits, their pictures and the task settings. Older backups restore as before and leave your tasks untouched.

## 0.8.47 — 2026-11-12

- **Prevent duplicates:** opening a page that is already open — from a link, a bookmark, another app or an address typed in a new tab — switches to that tab and its workspace instead of opening a second copy; the new tab closes. A page saved in the tree reopens as that saved link, in its own folder, so it doesn't land in the Inbox a second time. On by default; turn it off in _Settings → Behaviour → Prevent duplicates_ to open pages as new tabs next to the one they came from. Duplicate tab, pinned tabs, archived folders and tabs Chrome restores at startup are left alone.

## 0.8.46 — 2026-11-12

- **Volume bar snaps to marks:** the volume bar stops at 0, 1 and every 5 %, and arrow keys move one mark at a time. Turn it off in _Settings → Behaviour → Snap volume to marks_ to set any whole percent.
- **0.1 % volume steps:** turn on _Settings → Behaviour → Change volume in 0.1 % steps_ and dragging and the arrow keys move the volume by 0.1 %, with one decimal shown. It turns snapping off, and turning snapping on turns it off. YouTube and some other players only take whole percents and round to the nearest one.
- **Volume bar modes:** _Settings → Behaviour → Volume bar_ picks how the bar maps to the page volume. **Linear** spreads 0–100 % evenly. **Custom** gives the left half of the bar to 0–10 % (every 1 %) and the right half to 10–100 % (every 10 % with snapping), so quiet volumes are easy to set precisely. **Perceptual** moves evenly in loudness: the bar runs from −70 dB to 0 dB, the far left is true silence, and the number shows how far along the bar you are instead of the raw volume. Switching modes keeps the current volume.
- **Ruler while dragging:** grab the volume thumb and a small ruler slides out under the bar with its marks and numbers, the current mark lit; it slides back up when you let go.

## 0.8.45 — 2026-11-12

- **Sound panel that stays open:** turn on _Settings → Behaviour → Always show the sound panel_ and tabs playing sound appear under the header as soon as one starts, with the same controls as the speaker popup (switch to tab, play/pause, previous/next and volume with Media controls on). The panel hides again when nothing is playing, paused or muted.
- **Mute a tab for good:** every player in the sound list has its own mute switch. It uses Chrome's tab mute, so the tab stays silent even if it starts playing again or reloads, until you unmute it. Muted tabs stay in the list so you can unmute them there.
- **Agents give your tabs back:** when an agent such as Claude in Chrome pulls one of your tabs into its own group, the panel remembers the folder and the spot it came from. An agent group holding such tabs shows a return button in the Agents section: it puts them back in place, closes the agent's own tabs and the group. Closing all agent tabs and closing idle agent groups return them the same way instead of closing them. A Chrome group whose only tab the agent took is no longer taken over and renamed by the agent's group.

## 0.8.44 — 2026-11-10

- **Media buttons stay put:** on tabs playing audio, play/pause no longer jumps sideways when you hover the row, so the button stays under your pointer.
- **Browser tests all pass again:** the browser test scripts follow the current interface (hover-revealed row actions, the Bookmarks settings section, the new button order) and read the protocol version from the code instead of a fixed number.
- **No GitHub CI:** the GitHub Actions workflow was removed; checks run locally with `npm run check`.

## 0.8.43 — 2026-11-10

- **Full backup keeps all history:** full backups now include day-map paths and background-audio history (format version 3). Restoring replaces them, and a failed restore puts the previous ones back. Older version-2 backups still restore; older extension versions can't open version-3 files.
- **Menus and notifications in your language:** context-menu items, bookmark filing notifications (including the Undo button) and the page search title follow the interface language. Menus update right away when you switch language.
- **Bookmark auto-sort marks are reliable:** marks that keep restored bookmarks out of auto-sort are now kept by the background worker alone, so they are never lost. Undoing the deletion of a very large folder (over 10,000 bookmarks) restores everything. Undoing several deleted bookmarks puts them back in the right order.
- **Long bookmark lists stay fast:** folders with more than 200 visible rows render only what's on screen. Keyboard navigation scrolls to the focused row.
- **Clearer feedback:** you see a message when Media controls can't be turned on because access wasn't granted, when copying fails, and when a drag is dropped while the previous change is still saving.
- **Keyboard access:** Arrow Down on a tab's speaker icon opens the volume controls and focuses them. Tab or Escape returns to the speaker.
- **Fixes:** a resized pin tile no longer leaves a stuck preview when it disappears.

## 0.8.42 — 2026-11-10

- **Timers fire again:** auto-sleep, automatic snapshots, stale-tab cleanup and Work Buddy sync were reset every time the background worker woke up, so they rarely ran. Alarms are now only re-created when missing or changed.
- **Backups no longer break:** marking a folder as an agent group, a tab with a very long address or title, or more than 30 snapshots no longer makes export, import or full backup fail. Over-long titles already stored are trimmed on load. A full restore keeps your day-map paths and background-audio history and all device preferences. Imported pin folders and opener links point at the imported items. HTML export only links web and file addresses.
- **Safer actions:** expired AI proposals no longer close duplicate tabs before failing. Restoring an address that can't be reopened from the trash fails cleanly. Rule folders no longer reshuffle tabs on every navigation.
- **Bookmarks:** "Remove duplicates" no longer treats different pages of hash-routed apps (like Gmail threads) as the same. You can drop a bookmark at the end of its own folder, and undo puts moves back exactly. Bookmarklets can be renamed. Restored and undone bookmarks are no longer auto-sorted away. The notification Undo button works right after granting the permission. "Open all" reports errors.
- **Panel:** Library restore, undo and trash buttons ignore double clicks, and deleting a snapshot asks for a second click. The toast's Undo hides once another action could change what it would undo. Errors show inside Settings and the Library instead of behind them. Keyboard close after a cancelled hold, arrow-key tile resizing and double Enter in search work correctly.

## 0.8.41 — 2026-11-10

- **Bookmarks fully in Ukrainian and Polish:** Duplicates, the bookmark tree, the folder picker, Snapshots, Filing history and AI review proposals no longer fall back to English.
- **Error messages in your language:** bookmark, snapshot, Gemini, backup, Work Buddy and tab errors are now translated. Errors from the AI service are also recognised.
- **Sizes and dates in your language:** snapshot and storage sizes, plus dates in Snapshots and Filing history, follow the interface language.
- **Wording fixes:** Ukrainian uses "ШІ" consistently and no longer quotes English button names. Polish has more natural phrasing and correct grammatical gender for folders. "Side Buddy Manager" replaces the old product name in hints and page titles.
- **Translation checks:** the translation test now covers the whole extension, including error messages and names that come from data. Duplicate rows in the translation table now fail at load.

## 0.8.40 — 2026-11-10

- **Site check wording:** the results guide now names the **Позначити як справну** / **Oznacz jako sprawną** button instead of "Mark as fine", and a few Ukrainian and Polish descriptions read more naturally. The Polish text no longer assumes a male reader.
- **Dates in your language:** the "Last checked" time and the progress counter follow the interface language instead of the browser locale.
- **Guard against English fallbacks:** the translation test now covers the site check and fails if its text is built from variables, so missing translations are caught before release.

## 0.8.39 — 2026-11-10

- **Site check fully translated:** the "Problems" filter, every filter description and empty-list message, and the one-line hint under each problem link are now in Ukrainian and Polish too. The delete prompt names the list in your language.

## 0.8.38 — 2026-11-10

- **Site check in Ukrainian and Polish:** the bookmark site check (empty state, progress, results, statuses and delete prompts) is now fully translated instead of falling back to English.
- **Store images in every language:** Chrome Web Store screenshots and promo tiles now come in English, Ukrainian and Polish (`docs/chrome-web-store/assets/<lang>/`). The interface and demo data are shown in each language. The promo video can also be rendered per language.

## 0.8.37 — 2026-11-10

- **Agents section:** tab groups opened by AI agents no longer sit among your folders. A Chrome tab group whose name starts with an emoji, like the ✅ and ⌛ groups Claude opens, is listed in a collapsible **Agents** section below the tree, above the archive. The × on the section header closes the tabs of every agent group at once. Right-click a top-level folder → **Move to Agents** / **Move out of Agents** to override the guess, or turn the section off in **Settings → Behaviour → Agent tab groups**.
- **Close idle agent groups:** a new timer in **Settings → Behaviour**, off by default, closes the tabs of an agent group once nothing changed in it for 15 minutes to 3 days. The clock restarts when the agent renames the group or opens, closes or navigates a tab in it, and when you look at one of its tabs. Closed tabs go to **Recently removed**; saved links, tabs playing sound, tabs set to **Keep open** and the tab you are viewing stay.

## 0.8.36 — 2026-11-09

- **Pinned tiles swap places:** dropping a tile onto another now trades their places. The tile you land on moves into the spot you dragged from, and the rest of the grid stays where it was; before, it was pushed to the first free cell and could reshuffle the whole layout. Several tiles under a big one move together, and a tile that doesn't fit the vacated spot goes to the nearest free cell. Tiles move live while you drag, so you see the result before you drop, and the drop saves exactly the layout you saw, with no jump back while it saves. A tile that can't fit the vacated spot lands as close to it as possible instead of far down the grid.
- **Edit mode for the pinned grid:** the ✎ button in the pinned header (on hover) turns on edit mode. All cells show, with an extra empty row. Every tile gets a corner handle to resize it by dragging (or with the arrow keys once it has focus) and a × to unpin it. A toolbar changes columns, rows and square cells in place. Clicking a tile doesn't open it while you edit. **Done** or **Esc** leaves edit mode. The right-click menu and the grid settings popover still work as before.

## 0.8.35 — 2026-11-09

- **Pinned folders:** right-click a folder → **Pin folder** to give it a tile in the pinned grid. The tile is tinted with the folder colour and shows the first tabs inside as a 2×2 mosaic with a tab count; drag it to any cell and resize it like a pinned tab. Like a pinned tab, a pinned folder leaves the list while it is pinned; **Unpin folder** puts it back where it was, with everything inside. Revealing an item that lives in a pinned folder (from search, for example) opens the folder in the grid.
- **Open a folder in place:** clicking the tile grows it into the pinned area and the folder's tabs and subfolders pop in as tiles. The folder stays open while you click its tabs, so you can work through them. **←** (or **Esc**) steps back one level and the **Pinned tabs** crumb returns to the main pins; subfolders open inside with a breadcrumb trail. The panel eases its height instead of jumping, and "reduce motion" keeps only the fades.

## 0.8.34 — 2026-11-09

- Prepare Side Buddy Manager for Chrome Web Store with localized manifest metadata (English/Ukrainian/Polish), listing text, permission evidence, reviewer instructions and publication assets.
- Make automatic bookmark filing an explicit opt-in for fresh settings; preserve stored choices. Explain automatic Gemini requests directly beside the switch.
- Correct AI/About privacy disclosures and document bookmark editing, link checks, media controls and sensitive page snapshots. Add an in-app privacy-policy link.
- Add a reproducible store metadata/package check. This entry records preparation, not store publication or approval.

Release history, newest first. See the [README](README.md) for setup and current features.

### Unreleased

- **Bookmarks → AI sort:** hover and context-menu actions for individual bookmarks and folders (including all descendants), an optional organization goal, progress, cancellation, and reviewed moves with Undo. Explicit scopes no longer include unrelated selected bookmarks.
- **Bookmarks → Page snapshots:** save a full-page PNG, PDF, or self-contained MHTML web archive in local IndexedDB; browse dated captures, view them, download portable files, or delete a copy. The archive library keeps captures after their bookmark is deleted. MHTML includes a visual preview; download and open the file in Chrome/Edge for the full offline page. Archives are separate from regular JSON backups.
- Page capture adds the required Chrome `debugger` permission. It attaches only to a temporary, muted capture tab following an explicit request and closes that tab afterwards. No snapshot content is sent to AI.
- **Playing sound:** an inline volume slider and mute switch for each listed player.

### 0.8.33

- **Map of the day (Tracker → Map):** every site you used becomes a circle sized by focused time, and every move between them a line: solid for a link or a tab opened from a page, dashed for switching to a tab that was already open, dotted from the **New tab** hub for fresh starts. Click a site for its time, pages, where you came from and where you went next; drag to move, scroll to zoom. **▶ Replay** plays the day back move by move with the time and kind of each step, the slider jumps to any moment, and **Paths** lists the day's runs of pages (click one to show it on the map). ⤢ opens the map in a full tab. Days recorded before this update draw moves from the order of visits.
- **⤢ becomes close:** while the map (or Bookmarks) is open in its own tab, the panel's ⤢ button turns into a close button for that tab, so you don't have to find and close it by hand.
- **Paths are recorded from now on:** which page led to which, and how (link, opened in a new tab, tab switch, typed, back). Turn on **Detailed paths** in tracker Options to also tell typed addresses, searches, bookmarks and Back apart (Chrome asks once for navigation access). **Record paths between pages** turns it off. Paths stay in this browser, follow the same retention and are deleted with the day.
- **Focused time vs background:** tracked time was already only the tab in focus while Chrome itself has the focus. Now tabs that **play sound** while you work elsewhere (even in another app), and tabs **on screen in another Chrome window**, are recorded separately as background time. The map rings those sites, the site card shows "Sound in background" and "On screen, not focused", and **In the background** lists sites you only listened to. **Record background tabs** in Options turns it off.
- **Site check, review and move on:** **Open page** marks the result as under review (accent bar and a note) and shows a **×** to close the tab. **Mark as fine** or **Delete** closes the tab you opened for it, so a cleanup session leaves nothing open. A 🏠 button opens the site's home page and shows the site's state as a dot (green alive, red down). When both the page and the site are unreachable the result says so in red: safe to delete.

### 0.8.32

- **Bookmarks view:** the footer switcher is now **Tabs · Bookmarks · Tracker** (the active view shows its name, the others are icons). Bookmarks shows your real Chrome bookmarks in the same tree as tabs: guide lines, tinted folder glyphs with a count, chevrons, rows that animate in and out, and hover actions. Folders sit on top (on by default); **A–Z** order is a setting and only changes the view, while **Sort A–Z** in a folder's menu sorts it in Chrome too. An open folder with nothing in it says **Empty folder** and offers **Save current page here**. Expanded folders are remembered. Changes are ordinary Chrome bookmarks, so the browser's own manager sees them too. The ⤢ button opens the same view in a full tab. Chrome asks once for bookmark access.
- **Right-click and keyboard:** right-click (or Shift+F10, or ⋯) opens a menu like the tab menu. For a bookmark: Open (or **Switch to tab** when it is already open), open in a background tab or a new window, copy link, edit, move, delete. For a folder: open all, save current page here, new bookmark or folder here, sort A–Z, AI sort this folder, rename, move, delete. With several items selected (Ctrl/Shift-click or the select button) it opens, moves, AI-sorts or deletes them together. Bookmarks open in a tab show a dot, the current page gets the accent bar, and clicking an open bookmark switches to its tab instead of opening a copy. Arrow keys move and expand, Enter opens, Space selects, F2 edits, Delete deletes. Drag a link from a page onto a folder to bookmark it. Everything has Undo.
- **Bookmark tools as icon tabs:** **Bookmarks · Save page · Duplicates · Site check · Filing history**, icon only until selected, like the footer switcher (← / → move between them). The separate Search tab is gone: quick search already finds bookmarks. **Save page** explains that it works on the tab you are looking at, suggests the folder that already holds that site even without AI (and says why), or shows where the page is already saved so you can move it. **Site check** and **Filing history** explain their results with examples. Site check and Duplicates are laid out for the narrow panel.
- **Bookmark settings in one place:** **Settings → Bookmarks** holds bookmark access, folders on top, order, automatic filing, filing notifications and where new folders go. There are no separate settings inside the Bookmarks view any more.
- **Everything from Bookmark Helper:** Save page, Duplicates, Site check for dead links, and **AI sort** with a review step where you pick which moves to apply. AI uses the Gemini key from **Settings → AI**.
- **Automatic filing:** a bookmark saved with Chrome's star is moved into the right folder about a second later: by Gemini when a key is set, otherwise into the one folder that already holds bookmarks from that site. Only bookmarks that land in a root folder or the last-used folder are filed; a folder you picked on purpose, imports and bursts of new bookmarks are left alone. **Filing history** lists every move with Undo. Right-click a page or link for **Bookmark in suggested folder**.
- **Interaction fixes:** settings tabs scroll with the wheel and by dragging, and the active tab centres itself. In search, the filter chips sit at the bottom and ← / → switch between them (All, Tabs, …). The item menu opens with every section expanded. Pinned tiles larger than 1×1 keep their full size while you drag them.

### 0.8.31

- **UI/UX polish overhaul:** the panel is set in bundled Inter with four type sizes (13, 12, 11 and 10 px), three surface steps instead of borders, softer popover and dialog shadows, and one 2 px keyboard focus ring. The header is a workspace button with its colour dot and a plain "6 live, 38 saved" line; the footer is one bar with a segmented **Tabs | Tracker** control and 28 px icon buttons. Tree rows read state from colour and weight (folders medium with a tinted glyph and a right-aligned count, live tabs bright, saved and sleeping rows muted), and the save & close, remove, ⋯ and saved-address buttons appear on hover, focus or selection instead of all the time. The selected row gets a 2 px accent bar; the pinned header is sentence case and its actions show on hover. Pin tiles sit on the card surface with a ring only for the active tab. Settings uses pill tabs in one scrolling row, grouped setting cards with hairline dividers, theme cards with an "Aa" sample in each theme's real colours and accent swatches as circles. The item menu, search, dialogs and tracker share the same row, label and card language.

### 0.8.30

- **New tabs just close:** a New Tab, blank page or any page Chrome cannot reopen shows a plain **×** in its row instead of Save & close, and closing it leaves no saved link behind (Undo still brings the row back). Save & close of a folder or workspace also closes its new tabs and blank pages instead of keeping them as saved links.
- **See where sound is coming from:** a tab playing audio shows a pulsing speaker next to its title; clicking it switches to that tab. Folders and workspaces show the speaker too (with a count when several tabs play), so a collapsed folder still tells you the player is inside. When anything plays, a speaker button appears in the header next to the live count: with one source it jumps straight to that tab (switching workspace if needed), with several it lists them with their workspace.
- **Media controls:** hover a tab's speaker to mute it. Turn on **Settings → Behaviour → Media controls** for play/pause on the row, previous/next when you hover it, and a volume bar on the speaker. Chrome asks once for access to sites, because the buttons work inside the page. Next and previous know YouTube, YouTube Music, Spotify, SoundCloud and players with labelled buttons; elsewhere previous restarts the track. A paused player keeps its Play button (in the row and the header list) until the tab closes or leaves the site. Turn the setting off and the buttons go away; the speaker and mute stay. Previous and next slide open to the left of play/pause on hover, so play/pause never moves under the pointer; the header shows the same controls for the playing tab next to its speaker. Buttons, icons and the speaker animate in. Next and previous call the page's own media-key handlers first (what the keyboard's media keys do), so they work on YouTube Music and any player that supports media keys, and fall back to the on-page buttons. Pinned tiles that play sound get a pulsing speaker badge, and the right-click menu of any player (pinned tile or row) opens with a media bar: previous, play/pause, next, mute and volume.
- **New tab / New folder always visible:** the bar under the tree now stays pinned to the bottom of the panel instead of scrolling away with a long list. It still turns into the "Move to workspace root" drop target while dragging. At rest it is two plain buttons with a thin divider between them, with no box or extra line above.

### 0.8.29

- **Delete with contents:** the delete dialog for a folder, workspace or a selection of folders now offers a third, red **Delete with contents** button next to **Delete & keep contents**. It closes the open tabs inside, moves saved links to the trash and removes nested folders with their rules and native groups. Undo brings everything back.
- **Fix: full backup failed with automatic snapshots:** the backup format rejected the `automatic` flag on timer snapshots ("Unrecognized key(s) in object: 'automatic'"). Full export and restore accept it now.
- **Build no longer copies to a second directory:** the post-build step that mirrored the build into a stable unpacked folder is gone. Load `.output/chrome-mv3` directly.
- **Tabs opened from a pin get their own folder:** a page opened from a pinned tab used to drop to the bottom of the Inbox with an arrow pointing at nothing, because the pin is not in the tree. Now it lands in a folder named after the pin, first in the pin's workspace, with a pin mark on the row that switches to the pin. Later tabs from the same pin join that folder; tabs opened inside it stay there. The folder goes away once it holds nothing, so saved addresses keep it as a history of what you opened from the pin. Behaviour → **Group tabs opened from pins** turns it off.
- **Storage used:** **Settings → Data** shows how much space the extension takes in this profile, split into the IndexedDB part (library, activity, snapshots) and settings, plus the space the browser still offers.
- **Separated tabs visible on folders:** a folder or workspace whose open tabs sit in another window shows the same amber window mark as a tab, with the count, even when collapsed. Clicking it brings only those tabs back to the main window; the folder menu offers **Bring tabs back to main window** too.
- **New tab inside a folder:** an empty folder shows a **+** button in its row that opens a fresh Chrome tab filed there, and every folder menu starts with **New tab**. No more creating a tab in Inbox and dragging it in.
- **Auto group:** the footer's **AI group** button is now **Auto group** with two ways to organise: **Rules**, a library-wide list of the same local rule suggestions (grouped by folder, tick what you want, **Add N rules and route now**), **Active rules**, every routing rule in the library grouped by folder with its switch, delete and **Apply rules now**, and **Group tabs**, the existing Gemini grouping. Rules need no key and no network. The dialog fills the whole panel, like Settings.
- **Rule suggestions without AI:** a folder's **Auto-routing rules** section lists domains and address parts (path prefixes such as `/projects/849226`, id-like query values such as `tracker_id=349277-1074555`) that two or more tabs in that folder share and no tab elsewhere uses. **Add** opens the usual routing preview. The section hint shows how many are waiting.
- **Pinned section actions:** the PINNED header gains **Sleep all pinned** and **Save & close all pinned** buttons next to the grid settings; each shows only when it has something to do. Bulk selections can also be put to sleep (`bulk` action `sleep`).
- **Folder counts inside the icon:** a folder's tab count now sits inside a folder-shaped chip in the folder's colour instead of a separate number on the right; folders with a custom icon keep the number beside it. The "mapped Chrome group" stack glyph is gone; the switch in the folder menu still shows the mapping.
- **Keyboard commands:** besides search, six unbound commands can get a key in chrome://extensions/shortcuts: open the side panel, save & close the current tab, sleep the other tabs in the window, show the current tab in the tree, next workspace and previous workspace. **Settings → Behaviour** links to the shortcuts page.
- **Sleep unused tabs:** **Settings → Behaviour** can unload open tabs nobody looked at for 15 min to 4 h. The viewed tab, tabs playing sound and tabs set to **Never sleep** stay loaded. Off by default.
- **Save & close stale tabs:** optionally, open tabs untouched for 3 to 30 days are saved and closed once an hour. The saved link stays where the tab was; pinned, kept-open, audible and viewed tabs are left alone. The panel reports how many tabs a sweep closed. Off by default.
- **Automatic snapshots:** the whole library is copied every 15 minutes when something changed and the last 8 copies are kept under **Snapshots & recovery → Automatic snapshots**. Restoring adds the copy next to the current workspaces, labelled "· restored".
- **Copy and export as text:** a folder or workspace menu offers **Copy links**, **Copy as Markdown** and **Download HTML**, so a folder can be pasted into Notion, Obsidian, Slack or a document.
- **Notes on tabs:** the item menu of a tab or saved link has a **Notes** section; rows with notes show a small note icon and search already matches notes.
- **Right-click to file:** the page context menu gets **Save page to Nested Tabs** (moves the current tab into Inbox or one of the eight most recently used folders) and links get **Save link to Nested Tabs** (adds a saved link there). Needs the `contextMenus` permission; nothing leaves the browser.
- **Windows overview:** a window icon in the header lists every normal window with its tab count and front page, focuses a window on click, and brings separated tabs back to the main window. It replaces the separate "bring back" badge.
- **Switch to an open copy:** opening a saved link whose address is already open switches to that tab instead of opening a second one. Can be turned off in **Settings → Behaviour**.
- **Nest by opener:** optionally indent a tab under the tab it was opened from, with a small arrow, while both stay in the same folder.
- **MIT licence:** the project now ships a LICENSE file; the About page and README say so.

### 0.8.28

- **Readable dark theme:** secondary text in the default dark theme now meets WCAG AA (about 4.9:1 instead of 2.4:1), borders are visible, and the Solarized light primary colour is darker so links and buttons pass too. Nothing in the interface is smaller than 10 px any more; most secondary copy moved from 10 px to 11 px.
- **Save on close by default:** new workspaces save a link when a tab closes instead of asking. "Ask every time" stays available in the workspace menu, where the banner is now called **Closed tabs to review**. Existing workspaces keep their setting.
- **One footer bar:** the three stacked bottom rows are gone. One 36 px bar holds **Tabs**, **Tracker**, AI tools, search, the theme toggle and settings. The live/saved counts sit next to **Recent folders**, **New folder** sits next to **New tab** under the tree, and the version lives in **Settings → Data** and **About**. The tracker clock appears only once tracking has recorded time.
- **Calmer rows, bigger targets:** each row shows at most three actions (save & close or open all, close/remove, and a new **⋯** menu button), always visible and brighter when the row is hovered, keyboard-selected or focused. Sleep moved into the item menu. Folder chevrons span the row height, checkboxes have a 24 px click area, and inline buttons are 24 px. The invisible keyboard drag handle left the tab order.
- **Discoverable menu:** a one-time hint under the header and the empty state explain that right-click or **⋯** opens pin, notes, rules and more. The workspace menu uses a sliders icon so it is no longer confused with Settings.
- **Undo where it happens:** **Ctrl/Cmd+Z** undoes the last tree change and **Ctrl+Shift+Z** / **Ctrl+Y** redoes it; moves, deletions, archiving, removals and sorting show a short confirmation with an **Undo** button.
- **One vocabulary:** workspaces are "workspaces" and folders are "folders" across search, the recent list, timing and notes; the saved return address is now called **Saved address** everywhere ("Save address", "Return to saved address", "Save addresses"). Bulk actions read **Open all**, **Save addresses** and **Save & close all**. Icons no longer double up: down means "leaves Chrome into the tree" and up means "back into Chrome". Folders use folder-down (save & close all) and folder-up (open all); live tabs use a custom tab-strip-down (save & close). Losing a tab takes two steps: save & close first, then the X that appears in the same slot on the saved entry removes it. Chrome groups use a stack icon.
- **Settings regrouped:** **Behaviour** (folders on top, archive suggestions, bookmark search, the shortcut) replaces the Search and Workspaces sections; per-workspace close handling lives only in the workspace menu. Long policy text sits behind **Learn more**. The language, duplicate-scope and AI-scope selects use the themed select control. The light theme is called **Light**.
- **Pinned grid:** empty cells appear only while a tile is being dragged; otherwise the grid ends at the last tile.
- **Search:** AI search and its settings button show once a Gemini key is saved; until then a **Set up AI** link leads to the setup.

### 0.8.27

- **Work Buddy connection simplified:** the local bridge to Work Buddy on the same PC (`127.0.0.1:49837`) is gone, together with its host permission and access key. The Convex connection stays as a once-a-day backup of recorded activity; **Sync now** still uploads immediately and a failed upload is retried after 30 minutes. Older connection records drop the retired settings automatically.
- **Far fewer background writes:** revealing the active tab in the tree no longer saves the whole library on every tab switch, title-only page updates (players, chats, timers) no longer re-capture activity, and the tracker's panel reads extend the open visit instead of querying Chrome and rewriting on every poll. The background now tells open panels when activity changed, so the panel polls every 20 s instead of 5 s, and recap staleness is cached per input.
- **More resilient start-up:** a failure while opening the activity or backup database no longer disables every command until Chrome restarts; tab management keeps working and the tracker reports a clear storage error. The panel handshake retries three times before reloading the extension, so a slow service-worker wake is not mistaken for a stale one.
- **Safer partial failures:** a command that fails half-way (for example a bulk close that stops at one tab) now leaves an undo entry for the part that did happen. A full browser storage quota reports a clear message instead of a raw database error.
- **Restart-safe recovery:** the positions used to re-match tabs on the same site after an update survive a service-worker restart inside the recovery window.
- **Panel state merging:** focus requests carry a timestamp and the panel keeps the newest one even when a slower read answers later, so revealing a row cannot be undone by an in-flight refresh.
- **Housekeeping:** faster reconciliation on large libraries (no per-binding scans), a single alarm listener, the unused `searching` row prop removed, `.nvmrc` and an `engines` field for Node 22, and the today export reads only today's rows.

### 0.8.26

- **About section:** **Settings → Advanced → About** shows the version, a short note that the project is open source with links to the GitHub repository, issues and changelog, a few words about the author, and a **Support the author** button that opens tunerfest.app/support. All links open in a new tab; nothing is sent or tracked.

### 0.8.25

- **Today history export for Claude:** a separate JSON export includes only today's recorded activity and saved recap, plus tracker settings and rules. Uses the local date regardless of the selected day and includes the current interval. Full history export remains available.

### 0.8.24

- **Full history export for Claude:** download a JSON file from the tracker's Day recap section with all retained activity, including the current interval, recorded URLs and titles, project/folder context, time rules, tracker settings, and saved AI recaps. The export is independent of the selected day and needs no AI credentials. Nothing is sent automatically; review the private file before uploading it. Deleted or expired history cannot be recovered.

### 0.8.23

- **Pinned icons fit their tile:** a tile's icon now fills the space left after a small margin and the label, so it no longer touches the top edge. Large tiles show icons up to 64 px with a sharper favicon, and small tiles shrink the icon instead of cropping it. The tile size comes only from the grid. The dot that marks a saved (closed) pinned tab moved to the top-right corner, away from the label.

### 0.8.22

- **Petrol theme:** a dark theme on a deep petrol-teal background (#025A6C) with a light aqua accent.

### 0.8.21

- **Twelve new themes and a separate accent colour:** six dark themes (Slate, Midnight, Purple, Forest, Coffee, Solarized) and six light ones (Paper, Sky, Mint, Lavender, Rose, Solarized light), grouped into dark and light in **Settings → Appearance**. Pick an **Accent color** from 12 presets or your own colour. It replaces the theme's own accent and stays when you switch themes. **Theme default** brings the theme's accent back. Full backups include the accent.

### 0.8.20

- **Motion throughout the panel:** folders open and close smoothly, moved rows and pinned tiles glide to their new place, and the active-tab marker slides between rows. Panels, menus and the settings page ease in. Details are in [animation guide](docs/FEATURES.md#appearance-and-accessibility). The panel follows the system _Reduce motion_ setting.

### 0.8.19

- **Clearer folder structure:** tabs inside a folder now line up under the folder's icon, and the guide lines run from the folder's arrow. Open folders get a slightly lighter background. The drag grip and the empty space it took are gone, since the whole row drags. Keyboard dragging still works: screen readers and Tab focus still reach the hidden drag button.

### 0.8.18

- **Selection buttons by kind:** the selection bar now shows **Remove tabs (N)** whenever tabs or pinned tiles are selected and **Delete folders (N)** whenever folders are, each acting only on its own kind. Before, one button appeared and was disabled as soon as the selection mixed tabs and folders, or still held an item that had since been removed. Removed items also drop out of the selection.

### 0.8.17

- **Remove several tabs at once:** with tabs or pinned tiles selected, the selection bar has **Remove selected**. It asks for a second click, then closes the open ones and moves all of them, saved links included, to Recently removed. Kept-open tabs stay. Before, the bar could only save, close, open or move tabs, and delete folders.
- **Select several** in the item menu header starts a selection with that tab, tile or folder; Ctrl+ or Shift+click adds more.
- Protocol 25: reload the extension after updating.

### 0.8.16

- **No more duplicate pinned tabs after an update:** an extension update or reload starts a new session, and open tabs are matched back to their tree entries. Before, only an exact address matched, so a pinned app that had moved on (Gmail, Calendar, Slack, Docs) got a second, new entry next to its old one. Now a tab without an exact match returns to its former entry on the same site; a pinned tab only takes a formerly pinned entry, and among several on one site the one closest in the tab strip wins. A tab now on a different site still gets its own entry.

### 0.8.15

- **Closing never quits Chrome:** when **Save & close**, **Save & close all**, close, duplicate cleanup or AI grouping would close the last tabs of a window, a new tab opens there first and becomes active. Before, closing every tab closed the window, and with the last window Chrome itself.
- **Keep open:** a switch in a tab's item menu. Save & close all, closing selected tabs, duplicate cleanup and AI grouping skip the tab, and its own close buttons give way to a lock icon until you turn the switch off.
- **Never sleep:** a switch in a tab's item menu. Sleep all skips the tab, and Chrome's memory saver may not discard it either.
- Protocol 24: reload the extension after updating.

### 0.8.14

- **Tidier item menu:** the right-click menu of a tab or folder now reads top to bottom: actions for right now (open, pin, sleep, open all, open in a new window), then where the item lives (status, move to, favorite), then collapsible sections, then closing actions (save & close, close, archive, delete) at the bottom. Tabs have **Name & icon**, **Saved home** and **More**; folders have **Appearance**, **Project notes**, **Auto-routing rules** and **More**. Each section remembers whether you left it open. Rename and new subfolder are icons in the folder menu's header.
- **Full-panel settings:** Settings now cover the whole side panel and grow with it. Sections are grouped (General, Tabs & folders, Time tracking, Advanced); a wide panel shows them as a sidebar.
- **Work Buddy has its own settings section:** **Work Buddy on this PC** (local, no internet) and **Cloud sync** (internet, Convex) are separate cards with separate switches. Tracker options link to it instead of containing it.

### 0.8.13

- **Archive suggestions:** folders where no tab was opened for 30 days (Settings → Workspaces → **Archive suggestions**: off, 7, 14, 30, 60 or 90 days) appear in a collapsible list above the tree. For each one you can archive it, set a status, or keep it, which asks again after the same number of days. Folders with open tabs, empty, favorite and archived folders are skipped, and a folder stands in for stale subfolders inside it.
- Protocol 23: reload the extension after updating.

### 0.8.12

- **Open a folder in a new window:** **Open in new window** in a folder's item menu moves its open tabs into a new window, with page state kept, and opens its saved links there. The button shows how many tabs go along. Pinned tabs, pending closures and unreviewed sign-in addresses stay behind.
- **Bring back separated tabs:** when tabs are open outside the main window, a window button with their count appears in the panel header. One click moves them all back into the main window. Pinned tabs stay pinned, and emptied windows close.
- Protocol 22: reload the extension after updating.

### 0.8.11

- **Sleep tabs:** a moon button on a tab row puts that tab to sleep; on a folder row it puts all of the folder's open tabs to sleep. The same actions are in the item menu (**Sleep**, **Sleep all tabs**). Chrome unloads the page to free memory; the tab stays open in its place and reloads when you switch to it. The tab you are viewing and tabs playing sound stay awake. Sleeping tabs show a dimmed icon and title.
- Protocol 21: reload the extension after updating.

### 0.8.10

- **AI grouping covers every recorded tab in the scope:** saved links that are closed in Chrome are analyzed and moved along with open tabs, without being opened. **Include saved links** (on by default) turns this off. Window scope still contains only open tabs. Tabs in archived folders and closures awaiting your decision are left out, and archived folders are not offered as destinations.
- **Duplicates include saved links:** an open tab and a saved link, or two saved links, with the same address count as copies. The kept copy is a protected or annotated one first, then the saved link, then the older copy. Each copy has its own checkbox, and up to 100 are removed per apply. Removed copies go to Recently removed; open ones are closed.
- Applying skips a saved link that was opened, re-homed or moved since the proposal.
- Saved links' titles and addresses are now sent to Gemini when included; see PRIVACY.md.
- Protocol 20: reload the extension after updating.

### 0.8.9

- **AI grouping cleans duplicates:** the review lists open tabs whose exact address is already open in another tab being grouped. **Close duplicate tabs** is on by default. On apply, the extra copies close and their entries go to Recently removed, restorable for 30 days. One copy per address stays. Active, pinned, playing, away-from-home and annotated copies are never closed. The background rechecks the list before closing anything.
- Protocol 19: reload the extension after updating.

### 0.8.8

- **AI grouping no longer fails with "AI referenced an unknown destination folder."** Gemini now receives short labels (`f3`, `t12`) instead of 36-character IDs, which models sometimes garbled, and the reply is mapped back to real IDs.
- A proposal with a bad reference is repaired instead of rejected as a whole. An unknown destination folder becomes the existing folder with the same name, or a new folder. A workspace given as the destination becomes a new folder in it. A missing parent uses the destination's parent or the tabs' workspace. Unknown or duplicate tabs are left out. You still review every group before anything moves.

### 0.8.7

- **Folders on top** (Settings → Workspaces): folders stay above tabs in every folder and workspace, in your order. Automatic placements never put a tab between folders; only a manual drag does. Sort A–Z / By domain keeps folders as a separate block.
- **Separated windows:** open tabs outside the main window (the one with the most open tabs) show a window mark. Click it, or use **Move back to main window** in the item or pinned-tile menu.
- **Faster panel:** command responses no longer include full undo/redo and snapshot copies, only counts and summaries. Previously about 5 MB was sent per action for a 300-item tree.
- **Smaller undo history:** undo copies share unchanged items, so 30 steps are stored at roughly the size of one tree. The data format is unchanged.
- **Maintenance:** the side panel is split into focused files (tree row, pinned tile, item menu, dialogs, request helper, active-tab follow). Behavior is unchanged.
- Protocol 18: reload the extension after updating.
- Tests: the duplicates browser test waits for Chrome changes to settle before scanning. `projects-browser.mjs` still fails at its auto-follow step, as it already did in 0.8.6.

### Earlier versions

- **0.8.6** · Local delivery to Work Buddy on this PC; Convex kept as a scheduled cloud backup.
- **0.8.4** · Delete selected folders while keeping their contents; review fixes across sync, tracker, panel UI and translations.
- **0.8.2** · Work Buddy sync accepts the tracker's real interval IDs (fixes HTTP 400 uploads).
- **0.8.0** · Bottom dock, Recent projects and Working on, safer sign-in homes, compact timeline, diagnostics export.
- **0.7.8** · Full backup and restore.
- **0.7.7** · Duplicate review and cleanup.
- **0.7.6** · Tree keyboard navigation, Ukrainian and Polish, routing preview before applying.
- **0.7.5** · Performance and stability.
- **0.7.4** · Data and trust.
- **0.7.2** · Tree guides and compact row actions.
- **0.7.1** · Folder archive and folder reordering.
- **0.7.0** · Custom pinned grid.
- **0.6.1** · Custom folder statuses.
- **0.5.3** · Compact panel and active-tab follow.
- **0.5.0** · Automatic daily activity tracker.
- **0.3.0** · Search, bookmarks and AI grouping.
