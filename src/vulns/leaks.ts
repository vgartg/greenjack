import { v } from './types';

export const leaks = [
  v(548, 'directory-listing', ['Open directory listing', 'Открытый список файлов'], `GET /uploads/ HTTP/1.1

Index of /uploads/
  photo-1.jpg
  staff-2026.xlsx
  keys.txt`,
    ['There is no index page in a folder, and the web server shows a list of everything that lies there. Files that nobody has linked to become visible to anybody.', 'В папке нет главной страницы, и веб-сервер показывает список всего, что там лежит. Файлы, на которые никто не давал ссылок, видны всем.'],
    ['The address of a picture is cut off after the last slash. Search engines do the same by themselves: “Index of /backup” is a well-known query.', 'Адрес картинки обрезают после последнего слэша. Поисковики делают то же сами: «Index of /backup» давно известный запрос.'],
    ['Switch the listing off for the whole server. Keep private files outside the web root, and give them out through a program that checks the rights.', 'Выключи списки для всего сервера. Закрытые файлы держи вне веб-корня и отдавай через программу, которая проверяет права.']),
  v(530, 'backup-files', ['Backup file left on the server', 'Резервная копия осталась на сервере'], `GET /config.php      -> 200, empty page
GET /config.php.bak  -> 200, the whole source with the password`,
    ['An editor, an archiver or a hurried hand has left a copy next to the original. The server runs config.php, and it does not know config.php.bak and gives it out as text.', 'Редактор, архиватор или чья-то спешка оставили копию рядом с оригиналом. Файл config.php сервер выполняет, а config.php.bak ему незнаком, и он отдаёт его как текст.'],
    ['Known names are tried with .bak, .old, .swp, ~ and .zip, and besides them dump.sql and site.tar.gz. Scanners do this to every address on the internet around the clock.', 'Известные имена пробуют с .bak, .old, .swp, ~ и .zip, а ещё dump.sql и site.tar.gz. Сканеры круглые сутки делают это с каждым адресом в интернете.'],
    ['Deploy a clean build and not a working folder. Close such extensions in the web server. If a file has been lying open, change every password in it: somebody has probably read it.', 'Выкладывай чистую сборку, а рабочую папку не трогай. Закрой такие расширения в веб-сервере. Если файл уже лежал открытым, смени все пароли из него: скорее всего, его прочитали.']),
  v(527, 'exposed-git', ['Exposed .git folder', 'Открытая папка .git'], `GET /.git/HEAD    -> ref: refs/heads/main
GET /.git/config  -> url = https://deploy:S3cret@git.example/site.git`,
    ['The site was put on the server with git clone, and the service folder went there with it. It holds the whole source and its whole history, including passwords that were deleted long ago.', 'Сайт выложили на сервер через git clone, и служебная папка приехала вместе с ним. В ней весь код и вся его история, включая пароли, которые давно удалили.'],
    ['One request for /.git/HEAD tells whether the folder is there. Tools such as git-dumper then collect the objects one by one and restore the repository, even if listing is off. The file config often has an address with a login and a password in it.', 'Один запрос /.git/HEAD показывает, есть ли папка. Потом инструменты вроде git-dumper собирают объекты по одному и восстанавливают репозиторий, даже если списки файлов выключены. В файле config часто лежит адрес с логином и паролем.'],
    ['Deploy a build without .git, or close every path that begins with a dot, except .well-known. Secrets that have once been in the history must be changed: removing them in a new commit does not help.', 'Выкладывай сборку без .git или закрой все пути, которые начинаются с точки, кроме .well-known. Секреты, которые хоть раз попали в историю, надо сменить: удаление в новом коммите не помогает.']),
  v(598, 'secret-in-url', ['A secret in the address', 'Секрет прямо в адресе'], `GET /report?key=7f3a91c2 HTTP/1.1

access.log: 10.0.0.5 "GET /report?key=7f3a91c2" 200`,
    ['A key or a session number stands in the address of the page. Addresses are written down everywhere: in the logs of every server on the way, in the history of the browser, in statistics, in the header Referer.', 'Ключ или номер сессии стоит в адресе страницы. Адреса записывают везде: в журналах всех серверов по дороге, в истории браузера, в статистике, в заголовке Referer.'],
    ['People copy such addresses into chats and tickets and do not notice that a pass goes with them. Some of them are found by search engines.', 'Люди копируют такие адреса в чаты и заявки и не замечают, что вместе с ними отдают пропуск. Часть таких ссылок находят поисковики.'],
    ['Send secrets in the header Authorization or in a cookie. If a link has to open something by itself, make it work once and for a short time.', 'Передавай секреты в заголовке Authorization или в cookie. Если ссылка сама должна что-то открывать, сделай её одноразовой и короткой по сроку.']),
  v(532, 'secrets-in-logs', ['Secrets in log files', 'Секреты в журналах'], `GET /logs/app.log

12:00:04 POST /login body={"login":"vera","password":"kotik1987"}
12:00:05 GET /api/me authorization=Bearer eyJhbGciOi...`,
    ['For debugging the program writes whole requests into the log, with passwords and tokens. The log is read by more people than the database, lives longer, and is sent to outside services.', 'Для отладки программа пишет в журнал запросы целиком, вместе с паролями и токенами. Журнал читает больше людей, чем базу, живёт он дольше, и его отправляют во внешние сервисы.'],
    ['The attacker finds an open folder with logs, an account of a support employee, or the collector of errors. A fresh token from there works without any password.', 'Атакующий находит открытую папку с журналами, аккаунт сотрудника поддержки или сборщик ошибок. Свежий токен оттуда работает без всякого пароля.'],
    ['Cut secrets out in the logger itself, by the names of headers and fields. Let a test sign in with a known password and search the log for it.', 'Вырезай секреты в самом логгере, по именам заголовков и полей. Пусть тест войдёт с известным паролем и поищет его в журнале.']),
  v(209, 'verbose-errors', ['Error messages that tell too much', 'Слишком подробные ошибки'], `GET /item?id=abc

500 psycopg2.errors.InvalidTextRepresentation
  File "/srv/shop/db.py", line 41, in item
  postgresql://shop:hunter2@10.0.0.8/shop`,
    ['When something breaks, the server sends the visitor everything it knows: file names, versions, the text of the query, sometimes settings. This is a map for the next step.', 'Когда что-то ломается, сервер отправляет посетителю всё, что знает: имена файлов, версии, текст запроса, иногда настройки. Это карта для следующего шага.'],
    ['Errors are caused on purpose: a letter for a number, half of a JSON, a very long value. With SQL injection the text of the error carries data out.', 'Ошибки вызывают нарочно: буква вместо числа, половина JSON, очень длинное значение. При SQL-инъекции сам текст ошибки выносит наружу данные.'],
    ['Write the details into the log and give the visitor a number by which they can be found. Check the settings of the release: many frameworks show a detailed page until they are told not to.', 'Подробности пиши в журнал, а посетителю дай номер, по которому их найдут. Проверь настройки релиза: многие фреймворки показывают подробную страницу, пока им не запретят.']),
  v(215, 'debug-mode', ['Debug mode left on', 'Включённая отладка'], `GET /actuator/env   -> 200, all settings of the server
GET /?debug=1       -> 200, queries and keys under the page`,
    ['Tools for developers have stayed on in the working system: a debug panel, a console, a page with the state of the server. They show its insides, and some of them run commands.', 'Инструменты разработчика остались включёнными в рабочей системе: панель отладки, консоль, страница состояния сервера. Они показывают его внутренности, а некоторые выполняют команды.'],
    ['Known addresses are tried: /debug, /actuator, /phpinfo.php, /console, /server-status. The memory dump from Spring Actuator contains sessions and passwords of people who are on the site at the moment.', 'Пробуют известные адреса: /debug, /actuator, /phpinfo.php, /console, /server-status. В снимке памяти из Spring Actuator лежат сессии и пароли людей, которые сейчас на сайте.'],
    ['Let the release refuse to start with debugging on. Service pages belong to an inner address that cannot be reached from outside.', 'Пусть релиз не запускается с включённой отладкой. Служебным страницам место на внутреннем адресе, до которого снаружи не дойти.']),
  v(256, 'plaintext-passwords', ['Passwords stored as plain text', 'Пароли хранятся открытым текстом'], `SELECT name, pass FROM staff;

vera | kotik1987
gray | Winter2026!`,
    ['The table keeps the passwords as they were typed, or encrypted with a key that lies next to them. One leak opens all the accounts at once, and mail and banks with them, because people repeat passwords.', 'В таблице лежат пароли в том виде, в каком их ввели, или зашифрованные ключом, который хранится рядом. Одна утечка открывает сразу все аккаунты, а заодно почту и банк, потому что пароли люди повторяют.'],
    ['The table comes out through SQL injection, a backup, or an employee. Fast hashes such as MD5 and SHA-256 help little: a video card tries billions of them in a second.', 'Таблицу достают через SQL-инъекцию, резервную копию или сотрудника. Быстрые хеши вроде MD5 и SHA-256 почти не помогают: видеокарта перебирает их миллиардами в секунду.'],
    ['Store argon2id, scrypt or bcrypt with a salt for each password; the libraries add it themselves. Old records can be changed at the next sign-in of their owner.', 'Храни argon2id, scrypt или bcrypt с солью для каждого пароля, библиотеки добавляют её сами. Старые записи можно заменить при следующем входе владельца.']),
  v(522, 'exposed-credentials', ['Keys within reach of the page', 'Ключи в доступе у страницы'], `// bundle.js
const MAP_KEY = "AIza...";
const ADMIN_TOKEN = "eyJhbGciOi...";`,
    ['A key that only the server should have has got into a script, a template or an answer of the API. Everything a browser has loaded can be read.', 'Ключ, который должен быть только у сервера, попал в скрипт, шаблон или ответ API. Всё, что загрузил браузер, можно прочитать.'],
    ['Scripts and answers are searched for key, secret, token and for the beginnings of well-known keys: AKIA, AIza, ghp_, xoxb-. Mobile applications are unpacked and read in the same way.', 'В скриптах и ответах ищут key, secret, token и начала известных ключей: AKIA, AIza, ghp_, xoxb-. Мобильные приложения распаковывают и читают так же.'],
    ['Call outside services from your server and keep the key there. A key that has to be in the browser should be limited by domain and by rights. Let a scanner look for secrets in every commit.', 'Обращайся к внешним сервисам со своего сервера и держи ключ там. Ключ, которому нужно быть в браузере, ограничь по домену и правам. Пусть сканер ищет секреты в каждом коммите.']),
  v(201, 'secret-in-response', ['A secret inside the answer', 'Секрет в ответе сервера'], `POST /sms/send {"phone":"+7 900 000-00-07"}

200 {"sent":true,"debug":{"code":"482913"}}`,
    ['The server sends more than the page shows. A code that should arrive by text message comes back in the same answer, and the page just does not display it.', 'Сервер присылает больше, чем показывает страница. Код, который должен прийти в СМС, возвращается в том же ответе, а страница просто его не выводит.'],
    ['It is enough to open the network tab of the browser. People look for codes, hashes of passwords, inner notes, telephone numbers of others and fields with null that will be filled in for somebody else.', 'Достаточно открыть вкладку «Сеть» в браузере. Ищут коды, хеши паролей, внутренние пометки, чужие телефоны и поля с null, которые у кого-то другого будут заполнены.'],
    ['Describe every answer as a list of allowed fields and do not hand out the whole object. A test that compares the answer with this list notices a new field at once.', 'Описывай каждый ответ списком разрешённых полей и не отдавай объект целиком. Тест, который сверяет ответ с этим списком, сразу заметит новое поле.']),
  v(497, 'exposed-monitoring', ['Monitoring open to everybody', 'Мониторинг, открытый всем'], `GET /server-status

Srv  Client     Request
0-1  10.0.0.4   GET /cab?session=c41f09 HTTP/1.1
0-2  10.0.0.9   POST /gate/open HTTP/1.1`,
    ['A page with the state of the server was meant for its administrators. It lists requests that are being handled right now, with addresses, parameters and sessions of the people who sent them.', 'Страница состояния сервера предназначалась администраторам. На ней видны запросы, которые обрабатываются прямо сейчас: с адресами, параметрами и сессиями тех, кто их отправил.'],
    ['Known addresses are /server-status, /metrics, /actuator/httptrace, /debug/pprof. The page is reloaded every few seconds, and what appears in it is collected: inner addresses, names, tokens in query strings.', 'Известные адреса: /server-status, /metrics, /actuator/httptrace, /debug/pprof. Страницу обновляют каждые несколько секунд и собирают всё, что на ней появляется: внутренние адреса, имена, токены в параметрах.'],
    ['Bind such pages to an inner address or ask for a sign-in. Keep sessions out of addresses, then a list of requests gives away much less.', 'Привяжи такие страницы к внутреннему адресу или закрой входом. Не держи сессии в адресах, тогда список запросов выдаст гораздо меньше.']),
  v(1059, 'old-api-version', ['Forgotten API versions', 'Забытые версии API'], `GET /api/v3/door  -> 401
GET /api/v1/door  -> 200 {"code":"4471"}`,
    ['A new version has got checks, and the old one still runs because some client might need it. Nobody updates it, nobody watches it, and it reads the same database.', 'В новой версии появились проверки, а старая всё ещё работает: вдруг она нужна какому-нибудь клиенту. Её никто не обновляет, за ней никто не следит, и читает она ту же базу.'],
    ['The number in the address is changed: v2, v1, beta, internal. Old mobile applications and pages in web archives tell more addresses. Test servers with a copy of real data belong here too.', 'Меняют номер в адресе: v2, v1, beta, internal. Ещё адреса подсказывают старые мобильные приложения и копии страниц в веб-архивах. Сюда же относятся тестовые серверы с копией настоящих данных.'],
    ['Keep a list of everything that can be reached from outside, with an owner for each line. Give old versions a last day and answer 410 after it.', 'Веди список всего, что доступно снаружи, и у каждой строки пусть будет владелец. Назначь старым версиям последний день и после него отвечай 410.']),
];
