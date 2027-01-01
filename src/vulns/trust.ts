import { v } from './types';

export const trust = [
  v(290, 'ip-spoofing-header', ['Trust in X-Forwarded-For', 'Доверие к заголовку X-Forwarded-For'], `GET /admin HTTP/1.1
X-Forwarded-For: 127.0.0.1`,
    ['Behind a proxy the server sees only the address of the proxy, so the proxy writes the visitor’s address into a header. If the header is believed whoever sends it, a visitor may write any address there, for example a local one.', 'За прокси сервер видит только адрес самого прокси, поэтому тот пишет адрес посетителя в заголовок. Если верить заголовку от кого угодно, посетитель впишет туда любой адрес, например местный.'],
    ['Where access is refused, X-Forwarded-For, X-Real-IP, True-Client-IP and Forwarded are tried with 127.0.0.1 and addresses like 10.0.0.1. The same header helps to avoid a limit on tries: every request comes from a “new” address.', 'Там, где отказывают, пробуют X-Forwarded-For, X-Real-IP, True-Client-IP и Forwarded с 127.0.0.1 и адресами вроде 10.0.0.1. Тот же заголовок помогает обойти ограничение попыток: каждый запрос приходит с «нового» адреса.'],
    ['Let the proxy overwrite the header, and let the server believe it only when the connection comes from the proxy. Give access by sign-in: an address says where a request came from and nothing about who sent it.', 'Пусть прокси перезаписывает заголовок, а сервер верит ему, только когда соединение пришло от прокси. Доступ давай по входу в аккаунт: адрес говорит, откуда пришёл запрос, и ничего не говорит о том, кто его прислал.']),
  v(565, 'cookie-tampering', ['Trust in an unprotected cookie', 'Доверие к незащищённой cookie'], `Cookie: user=vera; role=guest
Cookie: user=vera; role=admin`,
    ['The server writes something important into a cookie and later reads it back without any check. A cookie is stored by the visitor, who can change it in the browser in a few seconds.', 'Сервер пишет в cookie что-то важное, а потом читает без всякой проверки. Cookie хранится у посетителя, и поменять её в браузере можно за несколько секунд.'],
    ['Readable values are changed first: a role, a number, a price, a date. If the cookie looks like noise, it is tried as Base64, which hides nothing.', 'Сначала меняют то, что читается: роль, номер, цену, дату. Если cookie похожа на шум, её пробуют раскодировать как Base64, он ничего не скрывает.'],
    ['Keep the data on the server and give the browser only a long random session number. If data must travel in the cookie, sign it and check the signature, and remember that an old signed value can be sent again.', 'Держи данные на сервере, а браузеру отдавай только длинный случайный номер сессии. Если данные всё же нужны в cookie, подпиши их и проверяй подпись. И помни, что старое подписанное значение можно прислать снова.']),
  v(352, 'csrf', ['Cross-site request forgery (CSRF)', 'Межсайтовая подделка запроса (CSRF)'], `<!-- on evil.example -->
<form action="https://bank.example/transfer" method="post">
  <input name="to" value="attacker"><input name="sum" value="5000">
</form><script>document.forms[0].submit()</script>`,
    ['The browser adds the cookie to a request by itself, whichever page has started it. So a page of a stranger can send a form to your site in the name of the one who is looking at it.', 'Браузер сам добавляет cookie к запросу, какая бы страница его ни начала. Поэтому чужая страница может отправить форму на твой сайт от имени того, кто её открыл.'],
    ['A link in a letter is enough, if the request changes something and carries no secret that only the real page knows. Requests by GET are the easiest: a picture with such an address sends one.', 'Хватает ссылки в письме, если запрос что-то меняет и в нём нет секрета, известного только настоящей странице. Проще всего с GET: такой запрос отправит картинка с нужным адресом.'],
    ['Put a random token into every form and compare it on the server, most frameworks can do that. Set SameSite=Lax or Strict for the cookie. Nothing should be changed by GET.', 'Клади в каждую форму случайный токен и сверяй его на сервере, большинство фреймворков это умеет. Ставь cookie SameSite=Lax или Strict. Через GET ничего менять нельзя.']),
  v(235, 'parameter-pollution', ['HTTP parameter pollution', 'Один параметр дважды (parameter pollution)'], `GET /gate?id=5&id=1

guard:  id = 5   (the first)
server: id = 1   (the last)`,
    ['Nobody has agreed what to do with a parameter that comes twice. PHP takes the last one, many Java servers the first, Express makes a list. When two programs handle one request, each may see its own value.', 'Никто не договорился, что делать с параметром, который пришёл дважды. PHP берёт последний, многие серверы на Java первый, Express делает список. Когда один запрос обрабатывают две программы, каждая может увидеть своё.'],
    ['The guard checks the allowed value, and the server behind it uses the other. The same works when a value is put into an address without encoding: %26id=1 becomes a second parameter in the internal request.', 'Охрана проверяет разрешённое значение, а сервер за ней использует другое. То же бывает, когда значение подставляют в адрес без кодирования: %26id=1 становится вторым параметром внутреннего запроса.'],
    ['Refuse a request with a repeated parameter. Pass on the value that has been checked, and build the new address with a library that encodes it.', 'Отклоняй запрос с повторённым параметром. Дальше передавай именно то значение, которое проверено, а новый адрес собирай библиотекой, которая его закодирует.']),
  v(436, 'interpretation-conflict', ['Proxy and server read one request differently', 'Прокси и сервер читают один запрос по-разному'], `GET /public/..;/admin HTTP/1.1

proxy:  /public/...   allowed
server: /admin`,
    ['Between the visitor and the application stand a balancer, a firewall and a cache. Each reads the request in its own way. Where the readings differ, the check is made on one request and another is carried out.', 'Между посетителем и приложением стоят балансировщик, экран и кеш. Каждый читает запрос по-своему. Там, где чтения расходятся, проверяют один запрос, а выполняют другой.'],
    ['Typical pairs are nginx with Tomcat and ..;/, two JSON parsers and a repeated key, a mail filter and a strange quoted name. The attacker looks for a spelling that one side ignores and the other understands.', 'Типичные пары: nginx с Tomcat и ..;/, два разборщика JSON и повторённый ключ, почтовый фильтр и странное имя в кавычках. Атакующий ищет запись, которую одна сторона пропускает, а другая понимает.'],
    ['Let one place bring the request to a single form and refuse what is ambiguous. Check rights where the action is done.', 'Пусть одно место приводит запрос к единому виду и отклоняет двусмысленное. Права проверяй там, где выполняют действие.']),
  v(601, 'open-redirect', ['Open redirect', 'Открытый редирект'], `https://bank.example/login?next=https://bank-example.evil/login`,
    ['After the sign-in the site sends the visitor to an address from the link and does not look where it leads. The link begins with a name people trust and ends on a page of a stranger.', 'После входа сайт отправляет посетителя на адрес из ссылки и не смотрит, куда он ведёт. Ссылка начинается с имени, которому верят, а заканчивается на чужой странице.'],
    ['Besides letters with false sign-in pages it helps in longer chains: it carries away an OAuth code, or leads a server that is only allowed to visit its own site to an internal address. Filters are passed with //evil.example, /\\evil.example and good.example@evil.example.', 'Кроме писем с поддельной страницей входа он помогает в цепочках: уносит код OAuth или приводит сервер, которому можно ходить только на свой сайт, на внутренний адрес. Фильтры обходят через //evil.example, /\\evil.example и good.example@evil.example.'],
    ['Accept only a path inside the site, or a short name from a list. If other sites are needed, compare the whole host after parsing the address, and do not search for a word in the string.', 'Принимай только путь внутри сайта или короткое имя из списка. Если нужны другие сайты, разбери адрес и сравни имя хоста целиком, а поиск слова в строке не используй.']),
  v(293, 'referer-check', ['Trust in the Referer header', 'Доверие к заголовку Referer'], `POST /admin/users/7/delete HTTP/1.1
Referer: https://shop.example/admin`,
    ['The server takes the header Referer as a proof that the request came from the admin page. The header is sent by the browser, and any other program writes what it likes there.', 'Сервер принимает заголовок Referer за доказательство, что запрос пришёл со страницы администратора. Этот заголовок отправляет браузер, а любая другая программа напишет в него что угодно.'],
    ['With curl it is one option: -e https://shop.example/admin. An ordinary account repeats the request of an administrator, and only the cookie is its own.', 'В curl это один ключ: -e https://shop.example/admin. Обычный аккаунт повторяет запрос администратора, своей остаётся только cookie.'],
    ['Check the role of the one who is signed in. Referer and Origin are good as a second line against CSRF and useless as a pass.', 'Проверяй роль того, кто вошёл. Referer и Origin годятся как вторая линия против CSRF, пропуском они быть не могут.']),
  v(1025, 'type-juggling', ['Loose comparison of types (type juggling)', 'Нестрогое сравнение типов'], `POST /door HTTP/1.1
Content-Type: application/json

{"code":true}`,
    ['In PHP and JavaScript == tries to bring two values to one type before comparing. So true equals any non-empty string, and in old PHP the string "0e123" equals "0e456", because both look like a zero.', 'В PHP и JavaScript == перед сравнением приводит значения к одному типу. Поэтому true равно любой непустой строке, а в старом PHP строка "0e123" равна "0e456", потому что обе похожи на ноль.'],
    ['In JSON one can send a type the form never would: true, 0, null, [] or {}. In PHP strcmp returned null for an array, and null == 0 counted as “equal”.', 'В JSON можно отправить тип, которого форма никогда не пришлёт: true, 0, null, [] или {}. В PHP strcmp для массива возвращал null, а null == 0 считалось «равно».'],
    ['Compare with === and check that the value is a string. For codes and hashes take a special function: hash_equals, timingSafeEqual.', 'Сравнивай через === и проверяй, что значение — строка. Для кодов и хешей бери особую функцию: hash_equals, timingSafeEqual.']),
  v(1284, 'negative-quantity', ['Amounts below zero', 'Количество меньше нуля'], `POST /transfer HTTP/1.1

{"to":"gray","amount":-500}`,
    ['The server subtracts the amount from one account and adds it to another. Nobody thought of a negative one, and with it the money flows backwards.', 'Сервер вычитает сумму с одного счёта и прибавляет к другому. Про отрицательную никто не подумал, а с ней деньги текут в обратную сторону.'],
    ['In shops a second item with the quantity -1 lowers the price of the basket. Besides minus one, people try zero, a fraction, 1e9, and a number too long for the field.', 'В магазинах второй товар с количеством −1 уменьшает сумму корзины. Кроме минус единицы пробуют ноль, дробь, 1e9 и число, которое не помещается в поле.'],
    ['State for every number whether it is whole and from what to what it may go, and check it on the server. A condition in the database, balance >= 0, catches what the code has missed.', 'Для каждого числа задай, целое ли оно и в каких пределах, и проверяй на сервере. Условие в базе, balance >= 0, поймает то, что пропустил код.']),
  v(1339, 'rounding-error', ['Rounding in somebody’s favour', 'Округление в чужую пользу'], `{"from":"A","to":"B","amount":0.005}

A: -0.00      B: +0.01`,
    ['One side of a transfer is rounded down and the other up. Each time a cent appears out of nothing. Programs repeat such things thousands of times an hour.', 'Одну сторону перевода округляют вниз, другую вверх. Каждый раз из ничего появляется копейка. Программа повторит такое тысячи раз в час.'],
    ['The attacker sends amounts smaller than the smallest coin, or exchanges there and back at two rates. What left is compared with what came.', 'Атакующий отправляет суммы меньше самой мелкой монеты или меняет туда и обратно по двум курсам. И сравнивает, сколько ушло и сколько пришло.'],
    ['Count money in whole cents. Round once, before the transfer, and use the same number on both sides. Refuse amounts that have more digits than the currency.', 'Считай деньги в целых копейках. Округляй один раз, до перевода, и используй одно число для обеих сторон. Отклоняй суммы, в которых знаков больше, чем бывает у валюты.']),
  v(942, 'cors-misconfiguration', ['CORS misconfiguration', 'CORS, который верит всем'], `Origin: https://evil.example

Access-Control-Allow-Origin: https://evil.example
Access-Control-Allow-Credentials: true`,
    ['A browser does not let a page read answers of another site. CORS headers lift this ban for sites the server names. If it names whoever asks, any page can read private answers with the visitor’s cookie.', 'Браузер не даёт странице читать ответы другого сайта. Заголовки CORS снимают этот запрет для сайтов, которые назовёт сервер. Если он называет любого, кто спросил, закрытые ответы с cookie посетителя прочитает любая страница.'],
    ['The victim opens a page of the attacker, and its script asks for /api/me on your site and sends the answer home. Checks like “ends with example.com” let in evilexample.com, and the value null comes from a sandboxed frame.', 'Жертва открывает страницу атакующего, её скрипт запрашивает /api/me на твоём сайте и отправляет ответ хозяину. Проверка «кончается на example.com» пускает evilexample.com, а значение null приходит из фрейма с sandbox.'],
    ['Keep a list of whole origins and compare them exactly. Allow credentials only where they are needed. Add Vary: Origin so that a cache does not mix the answers up.', 'Держи список полных источников и сравнивай точно. Разрешай cookie только там, где они нужны. Добавь Vary: Origin, чтобы кеш не перепутал ответы.']),
  v(807, 'untrusted-input-decision', ['A decision based on what the visitor says', 'Решение по словам посетителя'], `POST /gate HTTP/1.1

{"post":"north","time":"12:00"}      # it is 3 a.m.`,
    ['The server needs to know the time, the price or the country, and takes it from the request, though it could find it out itself. The page fills the field in honestly, and a visitor without the page does not have to.', 'Серверу нужно знать время, цену или страну, и он берёт их из запроса, хотя мог бы узнать сам. Страница заполняет поле честно, а посетитель без страницы не обязан.'],
    ['The attacker looks for fields that are never typed by hand: time, currency, discount, device. Each is changed on its own, and the answer shows whether it was believed.', 'Атакующий ищет поля, которые никто не вводит руками: время, валюта, скидка, устройство. Каждое меняют отдельно, и по ответу видно, поверили ли ему.'],
    ['Take from the request only what the visitor alone can know. Time comes from the clock of the server, the price from the catalogue, the country from your own data.', 'Бери из запроса только то, что может знать один посетитель. Время спрашивай у часов сервера, цену у каталога, страну у своих данных.']),
  v(472, 'hidden-field', ['Trust in a hidden field', 'Доверие к скрытому полю'], `<input type="hidden" name="price" value="4900">

item=17&price=1`,
    ['A form carries a value the visitor is not supposed to change: a price, a role, the number of a discount. It is hidden from the eye only, and comes back in an ordinary request.', 'Форма несёт значение, которое посетитель менять не должен: цену, роль, номер скидки. Оно спрятано только от глаз и возвращается в обычном запросе.'],
    ['The developer tools of the browser show all hidden fields, and the value is changed right there. The same goes for values in the address and for what the script keeps between steps.', 'Инструменты разработчика в браузере показывают все скрытые поля, и значение меняют прямо там. То же касается значений в адресе и всего, что скрипт хранит между шагами.'],
    ['Send only the number of the item and take the price from the database. What has to travel through the browser should be signed.', 'Передавай только номер товара, а цену бери из базы. То, что обязательно должно пройти через браузер, подписывай.']),
  v(444, 'request-smuggling', ['HTTP request smuggling', 'Контрабанда запросов (request smuggling)'], `POST / HTTP/1.1
Content-Length: 35
Transfer-Encoding: chunked

0

GET /admin HTTP/1.1
X: `,
    ['A request can state its length in two ways. When the front server believes one and the server behind it believes the other, the end of one request is taken for the beginning of the next.', 'Запрос может назвать свою длину двумя способами. Когда первый сервер верит одному, а сервер за ним другому, конец одного запроса принимают за начало следующего.'],
    ['The hidden piece passes the rules of the front server, because it was never seen there as a request. It is joined to the request of the next visitor, and takes their cookie, or gives them somebody else’s answer.', 'Спрятанный кусок проходит мимо правил первого сервера: тот не увидел в нём запроса. Он прилипает к запросу следующего посетителя и забирает его cookie или подсовывает ему чужой ответ.'],
    ['Use HTTP/2 up to the last server. Refuse requests that have both Content-Length and Transfer-Encoding, and let the front server write the request anew. Keep both servers up to date.', 'Доведи HTTP/2 до последнего сервера. Отклоняй запросы, где есть и Content-Length, и Transfer-Encoding, а первый сервер пусть собирает запрос заново. Обновляй оба сервера.']),
];
