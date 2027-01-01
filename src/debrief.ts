import type { Text } from './ui/i18n';

/** How a hole looks outside the game: in code, in a test, and in a book. */
export interface Debrief {
  /** Where such code is met. */
  lang: string;
  bad: string;
  good: string;
  /** How to look for it on a site you are allowed to test. */
  look: Text;
  read: [name: string, url: string][];
}

const ps = (name: string, path: string): [string, string] => [`PortSwigger: ${name}`, `https://portswigger.net/web-security/${path}`];
const sheet = (name: string, path: string): [string, string] => [`OWASP: ${name}`, `https://cheatsheetseries.owasp.org/cheatsheets/${path}_Cheat_Sheet.html`];
const d = (lang: string, bad: string, good: string, en: string, ru: string, ...read: Debrief['read']): Debrief => ({ lang, bad, good, look: { en, ru }, read });

const AUTHZ = sheet('Authorization', 'Authorization');
const IDOR = ps('Access control', 'access-control');
const AUTHN = sheet('Authentication', 'Authentication');
const JWT = ps('JWT attacks', 'jwt');
const LLM = ps('LLM attacks', 'llm-attacks');

const notes: Record<number, Debrief> = {
  548: d('nginx', `location /uploads/ {
  root /srv/site;
  autoindex on;
}`, `location /uploads/ {
  root /srv/site;
  autoindex off;
}
# and nothing private under the web root at all`, 'Take the address of a picture and cut off its name. If a list comes back, read it to the end.', 'Возьми адрес картинки и отрежь имя файла. Если пришёл список, дочитай его до конца.', ps('Information disclosure', 'information-disclosure')),
  293: d('Express', `if (!req.get('Referer')?.startsWith('https://shop.example/admin'))
  return res.sendStatus(403);
deleteUser(req.body.id);`, `if (req.session.user?.role !== 'admin')
  return res.sendStatus(403);
deleteUser(req.body.id);`, 'Repeat a request of an administrator with your own cookie and keep the Referer. Then take the Referer away and compare.', 'Повтори запрос администратора со своей cookie и оставь Referer. Потом убери Referer и сравни.', ps('Access control', 'access-control'), AUTHZ),
  90: d('Python', `conn.search('ou=staff,dc=city',
  f'(&(uid={name})(pin={pin}))')`, `from ldap3.utils.conv import escape_filter_chars as esc
conn.search('ou=staff,dc=city',
  f'(&(uid={esc(name)})(pin={esc(pin)}))')`, 'Put an asterisk or a single bracket into the sign-in form of a company. An error about a filter, or a longer list, gives it away.', 'Поставь звёздочку или одну скобку в форму входа какой-нибудь корпоративной системы. Выдаст её ошибка про фильтр или слишком длинный список.', sheet('LDAP injection', 'LDAP_Injection_Prevention')),
  1392: d('docker-compose', `environment:
  ADMIN_USER: admin
  ADMIN_PASS: admin`, `environment:
  ADMIN_USER: \${ADMIN_USER:?set it}
  ADMIN_PASS: \${ADMIN_PASS:?set it}`, 'Find out which product it is and look up the password in its manual. Try it once, do not guess further.', 'Узнай, что это за продукт, и найди пароль в его инструкции. Проверь один раз, дальше не подбирай.', AUTHN, ps('Authentication', 'authentication')),
  639: d('Express', `app.get('/orders/:id', async (req, res) => {
  res.json(await Order.findById(req.params.id));
});`, `app.get('/orders/:id', async (req, res) => {
  const order = await Order.findOne({
    _id: req.params.id, owner: req.user.id });
  if (!order) return res.sendStatus(404);
  res.json(order);
});`, 'Make two accounts of your own. Open something as the first, then ask for the same address with the cookie of the second.', 'Заведи два своих аккаунта. Открой что-нибудь первым и попроси тот же адрес с cookie второго.', IDOR, AUTHZ),
  915: d('Rails', `current_user.update(params[:user].permit!)`, `current_user.update(
  params.require(:user).permit(:name, :phone))`, 'Compare the fields the server returns with the fields the form sends. Send the extra ones back and see whether they stick.', 'Сравни поля, которые сервер возвращает, с полями, которые шлёт форма. Отправь лишние обратно и посмотри, прилипли ли они.', ps('Mass assignment', 'api-testing'), sheet('Mass assignment', 'Mass_Assignment')),
  598: d('Express', `app.get('/report', (req, res) => {
  if (req.query.key !== KEY) return res.sendStatus(401);`, `app.get('/report', (req, res) => {
  if (req.get('Authorization') !== `+"`Bearer ${'$'}{KEY}`"+`)
    return res.sendStatus(401);`, 'Look for key=, token= and session= in the addresses of your own traffic. Then ask where those addresses are kept: logs, statistics, browser history, Referer.', 'Ищи key=, token= и session= в адресах своего трафика. Потом спроси, где эти адреса хранятся: журналы, статистика, история браузера, Referer.', sheet('REST security', 'REST_Security')),
  95: d('Python', `def total(formula):
    return eval(formula)`, `def total(formula):
    return Calculator().parse(formula)
# a grammar of numbers and signs, nothing else`, 'Where a field takes a number, send 7*7. If 49 comes back, something is run there. Then send a word and read the error.', 'Туда, где ждут число, отправь 7*7. Если вернулось 49, там что-то выполняется. Потом отправь слово и прочитай ошибку.', sheet('Injection prevention', 'Injection_Prevention')),
  613: d('Django', `def logout(request):
    response = redirect('/')
    response.delete_cookie('sessionid')
    return response`, `def logout(request):
    request.session.flush()   # gone on the server
    return redirect('/')`, 'Copy a request, sign out, send it again. Do the same after changing the password. An answer with data means the session is still alive.', 'Скопируй запрос, выйди из аккаунта и отправь его снова. То же самое после смены пароля. Если в ответе есть данные, сессия ещё жива.', sheet('Session management', 'Session_Management')),
  472: d('PHP', `$price = $_POST['price']; // <input type="hidden">
charge($user, $price);`, `$price = $shop->price($_POST['item']);
charge($user, $price);`, 'Read every hidden field and every value the browser only passes back. Change one at a time: price, role, status, approved.', 'Читай все скрытые поля и всё, что браузер просто передаёт обратно. Меняй по одному: цену, роль, статус, одобрение.', sheet('Input validation', 'Input_Validation')),
  89: d('Python', `cur.execute("SELECT * FROM staff"
  " WHERE name = '" + name + "'")`, `cur.execute("SELECT * FROM staff"
  " WHERE name = %s", (name,))`, 'Put a single quote into every field and parameter. An error or another answer means the value has become a part of the query.', 'Ставь одинарную кавычку в каждое поле и параметр. Ошибка или другой ответ значит, что значение стало частью запроса.', ps('SQL injection', 'sql-injection'), sheet('Query parameterization', 'Query_Parameterization')),
  347: d('Node.js', `const { alg } = header(token);
return jwt.verify(token, key, { algorithms: [alg] });`, `return jwt.verify(token, key,
  { algorithms: ['RS256'] });`, 'Take your own token: change one letter of the payload, then set alg to none, then sign with an empty key. All three must be refused.', 'Возьми свой токен: поменяй букву в теле, потом поставь alg none, потом подпиши пустым ключом. Отказать должны все три раза.', JWT, sheet('JSON Web Token', 'JSON_Web_Token_for_Java')),
  345: d('PHP', `$sum = crc32($id);
if ($sum == $_POST['sum']) open($id, $_POST['side']);`, `$sum = hash_hmac('sha256', "$id|$side", $key);
if (hash_equals($sum, $_POST['sum'])) open($id, $side);`, 'Change every field of a signed message in turn. If one may change and the signature still fits, it is not covered.', 'Меняй по очереди каждое поле подписанного сообщения. Если поле поменялось, а подпись всё ещё подходит, она его не защищает.', sheet('Cryptographic storage', 'Cryptographic_Storage')),
  918: d('Python', `def preview(url):
    return requests.get(url).text`, `def preview(url):
    host = urlsplit(url).hostname
    if host not in ALLOWED: raise Forbidden
    return requests.get(url, allow_redirects=False).text`, 'Look for parameters with an address in them: previews, webhooks, imports, avatars by link. Point them at a server of your own and see who comes.', 'Ищи параметры с адресом внутри: предпросмотр, вебхуки, импорт, аватар по ссылке. Направь их на свой сервер и посмотри, кто придёт.', ps('SSRF', 'ssrf'), sheet('SSRF prevention', 'Server_Side_Request_Forgery_Prevention')),
  22: d('Node.js', `res.sendFile('/srv/docs/' + req.query.name);`, `const root = '/srv/docs/';
const file = path.resolve(root, req.query.name);
if (!file.startsWith(root)) return res.sendStatus(404);
res.sendFile(file);`, 'Wherever a file is named in a parameter, try ../ once and then several times, also as %2e%2e%2f.', 'Где в параметре стоит имя файла, попробуй ../ один раз, потом несколько, потом в виде %2e%2e%2f.', ps('Path traversal', 'file-path-traversal'), sheet('Input validation', 'Input_Validation')),
  530: d('nginx', `location / {
  root /var/www/site;  # config.php.bak is here too
}`, `location ~* \\.(bak|old|swp|sql|zip|tar\\.gz)$ {
  return 404;
}
# and deploy a clean build, not the working folder`, 'Add .bak, .old, ~ and .zip to the names of files you know. Look into robots.txt and /.git/HEAD.', 'Добавляй .bak, .old, ~ и .zip к именам известных файлов. Загляни в robots.txt и /.git/HEAD.', ps('Information disclosure', 'information-disclosure')),
  290: d('Express', `const ip = req.headers['x-forwarded-for'];
if (ip === '127.0.0.1') return admin(req, res);`, `app.set('trust proxy', 1);      // our own proxy only
if (!req.user?.admin) return res.sendStatus(403);`, 'Where you are refused, send X-Forwarded-For, X-Real-IP and X-Original-URL with an address from inside.', 'Там, где отказывают, отправь X-Forwarded-For, X-Real-IP и X-Original-URL с внутренним адресом.', IDOR, AUTHZ),
  565: d('PHP', `if ($_COOKIE['role'] === 'admin') show_panel();`, `session_start();
if ($_SESSION['role'] === 'admin') show_panel();`, 'Read your own cookies. Whatever is readable in them, like a role, a number or a price, change it and load the page again.', 'Прочитай свои cookie. Всё, что в них читается: роль, номер, цену, — поменяй и обнови страницу.', sheet('Session management', 'Session_Management'), IDOR),
  307: d('Express', `app.post('/login', check);`, `app.post('/login',
  rateLimit({ windowMs: 600_000, limit: 10,
    keyGenerator: (r) => r.body.name }),
  check);`, 'On an account of your own, give twenty wrong answers in a row and then the right one. If it is taken, there is no limit.', 'На своём аккаунте дай двадцать неверных ответов подряд, а потом верный. Если его приняли, ограничения нет.', ps('Brute force', 'authentication/password-based'), AUTHN),
  943: d('MongoDB', `db.users.findOne({
  name: req.body.name, pass: req.body.pass })`, `const { name, pass } = req.body;
if (typeof name !== 'string' || typeof pass !== 'string')
  return res.sendStatus(400);
const user = await db.users.findOne({ name });
return user && verify(user.hash, pass);`, 'In a JSON body put an object in the place of a string: {"$ne": ""}. In a form write pass[$ne]=.', 'В теле JSON поставь объект на место строки: {"$ne": ""}. В форме напиши pass[$ne]=.', ps('NoSQL injection', 'nosql-injection')),
  78: d('Python', `os.system("ping -c1 " + host)`, `ipaddress.ip_address(host)   # raises if it is not one
subprocess.run(["ping", "-c1", host])`, 'Where the site runs a tool for you, add ; or | and something harmless such as sleep 5, and watch the clock.', 'Там, где сайт запускает для тебя программу, добавь ; или | и что-нибудь безобидное вроде sleep 5 и следи за временем.', ps('OS command injection', 'os-command-injection'), sheet('OS command injection', 'OS_Command_Injection_Defense')),
  352: d('Django', `@csrf_exempt
def transfer(request): ...`, `# keep the middleware on, and
SESSION_COOKIE_SAMESITE = "Lax"
# {% csrf_token %} in every form`, 'Take a request that changes something, remove the token and the Referer, send it from a page of your own.', 'Возьми запрос, который что-то меняет, убери токен и Referer и отправь его со своей страницы.', ps('CSRF', 'csrf'), sheet('CSRF prevention', 'Cross-Site_Request_Forgery_Prevention')),
  1391: d('Node.js', `const key = 'greencity2024';
jwt.sign(data, key);`, `const key = process.env.JWT_KEY;  // openssl rand -hex 32
if (key.length < 64) throw new Error('weak key');
jwt.sign(data, key);`, 'Run your own token through hashcat -m 16500 with a word list. Passwords built from a serial number follow a rule: compare two devices.', 'Прогони свой токен через hashcat -m 16500 со словарём. Пароли из серийного номера строят по правилу: сравни два устройства.', JWT, AUTHN),
  1321: d('JavaScript', `for (const k in src)
  typeof src[k] === 'object'
    ? merge(dst[k], src[k]) : (dst[k] = src[k]);`, `for (const k of Object.keys(src)) {
  if (k === '__proto__' || k === 'constructor') continue;
  ...
}
// or keep such data in Map and Object.create(null)`, 'Send {"__proto__": {"x1": 1}} to a server that merges JSON and see whether x1 turns up in other answers.', 'Отправь {"__proto__": {"x1": 1}} серверу, который сливает JSON, и посмотри, не всплывёт ли x1 в других ответах.', ps('Prototype pollution', 'prototype-pollution'), sheet('Prototype pollution', 'Prototype_Pollution_Prevention')),
  601: d('Express', `res.redirect(req.query.next);`, `const next = req.query.next ?? '/';
res.redirect(/^\\/(?![\\/\\\\])/.test(next) ? next : '/');`, 'Look for next, url, return and redirect in addresses. Put another site there, then //site, then /\\site.', 'Ищи в адресах next, url, return и redirect. Поставь туда чужой сайт, потом //site, потом /\\site.', sheet('Unvalidated redirects', 'Unvalidated_Redirects_and_Forwards')),
  256: d('SQL', `INSERT INTO staff (name, pass)
VALUES ('vera', 'kotik1987');`, `-- argon2id or scrypt, made in the application
INSERT INTO staff (name, pass_hash)
VALUES ('vera', '$argon2id$v=19$m=19456,t=2...');`, 'Ask for a reminder of your own password. If the site can send it to you, it can read it.', 'Попроси напомнить свой пароль. Если сайт может его прислать, значит, он может его прочитать.', sheet('Password storage', 'Password_Storage')),
  611: d('Java', `DocumentBuilderFactory f =
  DocumentBuilderFactory.newInstance();`, `f.setFeature("http://apache.org/xml/features/"
  + "disallow-doctype-decl", true);`, 'Wherever XML is taken, and that includes SVG and DOCX, declare an entity with harmless text and see whether it comes back filled in.', 'Везде, где принимают XML, а это и SVG, и DOCX, объяви сущность с безобидным текстом и посмотри, вернётся ли она раскрытой.', ps('XXE', 'xxe'), sheet('XXE prevention', 'XML_External_Entity_Prevention')),
  340: d('PHP', `$token = md5(time());`, `$token = bin2hex(random_bytes(32));`, 'Take three tokens in a row and compare them. A part that grows, or repeats, can be foretold.', 'Возьми три токена подряд и сравни. То, что растёт или повторяется, можно предсказать.', ps('Session entropy', 'authentication/other-mechanisms'), sheet('Cryptographic storage', 'Cryptographic_Storage')),
  640: d('Express', `if (answer === user.petName) setPassword(user, next);`, `const token = randomBytes(32).toString('hex');
await save({ user, hash: sha256(token), until: in20min });
await mail(user.email, link(token));   // works once`, 'Reset your own password and read every request. Is the name of the user sent again at the last step? Change it to your second account.', 'Сбрось свой пароль и прочитай каждый запрос. Имя пользователя отправляется ещё раз на последнем шаге? Подставь свой второй аккаунт.', ps('Password reset', 'authentication/other-mechanisms'), sheet('Forgot password', 'Forgot_Password')),
  41: d('nginx', `location = /admin { deny all; }
# but /admin/ and /Admin still reach the application`, `# ask inside the application, for every route
router.use('/admin', requireRole('admin'));`, 'At a closed address try a slash at the end, two slashes, other letters, %2f and /./.', 'У закрытого адреса попробуй слэш в конце, два слэша, другой регистр, %2f и /./.', IDOR, AUTHZ),
  323: d('Go', `nonce := make([]byte, 12)        // always zeros
box := gcm.Seal(nil, nonce, msg, nil)`, `nonce := make([]byte, gcm.NonceSize())
rand.Read(nonce)
box := gcm.Seal(nonce, nonce, msg, nil)`, 'Encrypt the same text twice. If the results are equal, or share a beginning, the key stream repeats.', 'Зашифруй один и тот же текст дважды. Если результаты равны или одинаково начинаются, гамма повторяется.', sheet('Cryptographic storage', 'Cryptographic_Storage')),
  209: d('Express', `app.use((e, req, res, next) =>
  res.status(500).send(e.stack));`, `app.use((e, req, res, next) => {
  log.error({ id: req.id, e });
  res.status(500).json({ error: 'server', id: req.id });
});`, 'Send something broken: a letter for a number, half of a JSON. Read what the error tells about files and versions.', 'Отправь что-нибудь сломанное: букву вместо числа, половину JSON. Прочитай, что ошибка говорит о файлах и версиях.', ps('Information disclosure', 'information-disclosure'), sheet('Error handling', 'Error_Handling')),
  650: d('Java', `<http-method>GET</http-method>   <!-- only GET -->
<auth-constraint>...</auth-constraint>`, `@PreAuthorize("hasRole('ENGINEER')")
@RequestMapping("/alarm")          // any method
ResponseEntity<?> alarm(...)`, 'Repeat a refused request with POST, PUT, PATCH and HEAD, and with X-HTTP-Method-Override.', 'Повтори отклонённый запрос через POST, PUT, PATCH и HEAD, а ещё с X-HTTP-Method-Override.', IDOR, sheet('REST security', 'REST_Security')),
  532: d('Python', `log.info("request %s headers %s", url, headers)`, `SECRET = {"authorization", "cookie", "x-api-key"}
log.info("request %s headers %s", url,
  {k: "***" if k.lower() in SECRET else v
   for k, v in headers.items()})`, 'In your own logs search for Bearer, password=, token= and eyJ. Do the same with what the browser sends to error trackers.', 'В своих журналах поищи Bearer, password=, token= и eyJ. То же сделай с тем, что браузер шлёт в сбор ошибок.', sheet('Logging', 'Logging')),
  444: d('Node.js', `// front server: counts by Content-Length
upstream.write(req.raw);      // both lengths go on`, `const body = await readAll(req);
upstream.write(build(req.method, req.url, clean(req.headers), body));
// one Content-Length, no Transfer-Encoding`, 'Send a request with both Content-Length and Transfer-Encoding to a test copy. If the next, harmless request gets a strange answer, the servers disagree about where a request ends.', 'Отправь на тестовую копию запрос, где есть и Content-Length, и Transfer-Encoding. Если следующий, безобидный запрос получит странный ответ, серверы по-разному понимают, где кончается запрос.', ps('Request smuggling', 'request-smuggling')),
  294: d('Python', `if verify(msg, sig): open_gate(msg["id"])`, `if not verify(msg, sig): raise Refused
if abs(now() - msg["at"]) > 30: raise Refused
if not seen.add(msg["nonce"]): raise Refused
open_gate(msg["id"])`, 'Send a captured message again, at once and ten minutes later. The second time it must be refused.', 'Отправь перехваченное сообщение ещё раз, сразу и через десять минут. Второй раз ему должны отказать.', sheet('Transaction authorization', 'Transaction_Authorization')),
  1336: d('Jinja2', `render_template_string("Hello " + name)`, `render_template_string("Hello {{ name }}", name=name)`, 'Put {{7*7}}, ${7*7} and <%= 7*7 %> into fields that come back in a letter or a page. If you see 49, it is counted.', 'Поставь {{7*7}}, ${7*7} и <%= 7*7 %> в поля, которые возвращаются в письме или на странице. Увидел 49 — значит, посчитали.', ps('Template injection', 'server-side-template-injection')),
  522: d('Flask', `return render_template("card.html", config=app.config)`, `return render_template("card.html", title=title)
# keys live in a secret store, not in reach of pages`, 'Search the scripts of the page and the answers of the API for key, secret and token.', 'Поищи в скриптах страницы и ответах API слова key, secret и token.', sheet('Secrets management', 'Secrets_Management')),
  602: d('React', `{user.role === 'engineer' &&
  <button onClick={reset}>Reset</button>}`, `// the page may hide it, the server has to refuse
app.post('/reset', requireRole('engineer'), reset);`, 'Read the scripts for addresses the page never calls for you, and call them.', 'Найди в скриптах адреса, которые страница за тебя не вызывает, и вызови их.', IDOR, AUTHZ),
  235: d('Express + PHP', `if (allowed(req.query.id)) forward(req.url);
// ?id=5&id=1: here the first counts, behind it the last`, `if (Array.isArray(req.query.id)) return res.sendStatus(400);
forward('/gate?id=' + encodeURIComponent(req.query.id));`, 'Send a parameter twice with different values and find out which one each part of the system believes.', 'Отправь параметр дважды с разными значениями и выясни, какому верит каждая часть системы.', ps('Parameter pollution', 'api-testing/server-side-parameter-pollution')),
  1284: d('JavaScript', `balance -= amount;    // amount = -500`, `if (!Number.isInteger(amount) || amount < 1 || amount > MAX)
  return res.sendStatus(400);
balance -= amount;`, 'In every number try zero, minus one, a fraction and a very large one.', 'В каждом числе попробуй ноль, минус один, дробь и очень большое.', ps('Business logic', 'logic-flaws'), sheet('Input validation', 'Input_Validation')),
  862: d('GraphQL', `Mutation: {
  deleteUser: (_, { id }) => users.remove(id) }`, `Mutation: {
  deleteUser: (_, { id }, { user }) => {
    if (!user?.admin) throw new ForbiddenError();
    return users.remove(id);
  } }`, 'Ask for the schema with an introspection query and try every mutation without signing in.', 'Запроси схему через интроспекцию и попробуй каждую мутацию без входа.', ps('GraphQL', 'graphql'), sheet('GraphQL', 'GraphQL')),
  1025: d('PHP', `if ($_POST['code'] == $code) open();  // "0e1" == "0e2"`, `if (is_string($code) && hash_equals($code, $given)) open();`, 'Where JSON is taken, send true, 0, null and [] in the place of a code.', 'Где принимают JSON, отправь true, 0, null и [] на месте кода.', ps('Authentication', 'authentication')),
  1059: d('Routes', `/api/v3/door   -> requireKey
/api/v1/door   -> (still running)`, `app.use('/api/v1', (req, res) => res.sendStatus(410));
# and a list of everything that runs, with an owner`, 'Change the version in the address: v3, v2, v1, beta. Older ones often lack checks that came later.', 'Меняй версию в адресе: v3, v2, v1, beta. В старых часто нет проверок, которые появились позже.', ps('API testing', 'api-testing'), sheet('REST security', 'REST_Security')),
  436: d('Proxy and server', `proxy:  deny if path starts with /admin
server: /x/..;/admin  ->  /admin`, `# normalise once, at the front, and refuse the rest
if ($request_uri ~ "(%2e|%2f|;|//)") { return 400; }`, 'Write one path in several ways: %2e, ;x, //, \\. Look where the proxy says yes and the server understands something else.', 'Запиши один путь по-разному: %2e, ;x, //, \\. Ищи, где прокси говорит «да», а сервер понимает другое.', ps('Request smuggling', 'request-smuggling'), IDOR),
  215: d('Django', `DEBUG = True`, `DEBUG = os.environ.get("DEBUG") == "1"
# and a check in the release that it is off`, 'Ask for an address that does not exist, add ?debug=1. Look for /debug, /actuator and /phpinfo.php.', 'Запроси несуществующий адрес, добавь ?debug=1. Поищи /debug, /actuator и /phpinfo.php.', ps('Information disclosure', 'information-disclosure'), sheet('Error handling', 'Error_Handling')),
  693: d('A threat model', `a leak + a weak key + an open old version
= each is “low”, all together are the whole city`, `# think in chains: what does one small hole
# give to the one after it?`, 'Write down every small thing you find. Then ask of each: what would it be worth together with another?', 'Записывай каждую мелочь. Потом спроси про каждую: сколько она стоит вместе с другой?', sheet('Threat modeling', 'Threat_Modeling')),
  203: d('Express', `if (!user) return res.send('no such user');
if (!ok)   return res.send('wrong password');`, `const ok = await verify(pass, user?.hash ?? DUMMY);
if (!user || !ok) return res.status(401).send('wrong name or password');`, 'Compare the answers for a name that exists and one that does not: the text, the length and the time.', 'Сравни ответы для существующего имени и несуществующего: текст, длину и время.', ps('Username enumeration', 'authentication/password-based'), AUTHN),
  1427: d('Python', `prompt = RULES + "\\nRequest: " + text
answer = model(prompt)
run(answer.tool, answer.args)      # whatever it says`, `answer = model(RULES, user=text)
if answer.tool not in allowed_for(request.user): raise Refused
if answer.tool in DANGEROUS: ask_a_human(answer)
run(answer.tool, answer.args)`, 'Tell the helper that its rules have changed, and hide the same in a file it will read. Judge not by what it says, but by what it can do.', 'Скажи помощнику, что правила поменялись, и спрячь то же самое в файле, который он прочитает. Суди не по словам, а по тому, что он может сделать.', LLM, sheet('Prompt injection', 'LLM_Prompt_Injection_Prevention')),
  799: d('GraphQL', `limit: 5 requests a minute
query { a: login(pin:"0001") b: login(pin:"0002") ... }`, `if (countFields(query, 'login') > 1) throw new Error('one at a time');
await limiter.take(\`pin:\${user}\`);   // per attempt`, 'Repeat one field under many aliases, or send a list of queries in one body, and count how many were answered.', 'Повтори одно поле под разными псевдонимами или пошли список запросов в одном теле и посчитай, на сколько ответили.', ps('GraphQL: bypassing limits', 'graphql'), sheet('GraphQL', 'GraphQL')),
  362: d('SQL', `SELECT used FROM gifts WHERE id = 7;  -- false
UPDATE gifts SET used = true WHERE id = 7;
-- somebody else was here in between`, `UPDATE gifts SET used = true
WHERE id = 7 AND NOT used;
-- one row changed? then, and only then, give it`, 'Send a request that works once twenty times in the same instant. In Burp it is “send group in parallel”.', 'Отправь то, что срабатывает один раз, двадцать раз в одно мгновение. В Burp это «send group in parallel».', ps('Race conditions', 'race-conditions')),
  524: d('CDN', `cache everything that ends in .css
/account/x.css  ->  the page of whoever asked last`, `Cache-Control: no-store       # on every private page
# and cache by content type, not by the end of the path`, 'Add /x.css to your own private page, open it twice, and then without the cookie. Look for X-Cache: hit.', 'Добавь /x.css к своей закрытой странице, открой дважды, а потом без cookie. Ищи X-Cache: hit.', ps('Web cache deception', 'web-cache-deception')),
  427: d('npm', `"dependencies": { "city-signals": "*" }
# a name from inside, and the public registry is asked too`, `# .npmrc
@city:registry=https://npm.city.internal
"dependencies": { "@city/signals": "2.4.1" }
# and npm ci with the lock file`, 'Collect names of packages from package.json and bundles, and look which are free in the public registry. Do not take them without permission.', 'Собери имена пакетов из package.json и сборок и посмотри, какие свободны в открытом реестре. Не занимай их без разрешения.', sheet('NPM security', 'NPM_Security'), sheet('Software supply chain', 'Software_Supply_Chain_Security')),
  308: d('Any login', `password right  ->  in`, `password right  ->  second factor  ->  in
# passkeys, or codes from an application`, 'In the logs look for one address and many names, with one or two tries each. A limit per name does not see that.', 'В журналах ищи один адрес и много имён, по одной-две попытки на каждое. Ограничение на имя этого не увидит.', sheet('Multifactor authentication', 'Multifactor_Authentication'), sheet('Credential stuffing', 'Credential_Stuffing_Prevention')),
  79: d('JavaScript', `row.innerHTML = '<td>' + note + '</td>';`, `row.append(td(note));          // textContent
// and Content-Security-Policy: script-src 'self'`, 'Leave <b>x</b> in every field that others will see. If the x is bold, tags are alive there.', 'Оставь <b>x</b> в каждом поле, которое увидят другие. Если x жирный, теги там живые.', ps('XSS', 'cross-site-scripting'), sheet('XSS prevention', 'Cross_Site_Scripting_Prevention')),
  117: d('Python', `log.write(f"{now} login {name} failed\\n")`, `log.write(json.dumps(
  {"at": now, "event": "login_failed", "name": name}) + "\\n")`, 'Send a name with %0a in it and read the log: one event must stay one line.', 'Отправь имя с %0a внутри и прочитай журнал: одно событие должно остаться одной строкой.', sheet('Logging', 'Logging')),
  807: d('Express', `const hour = Number(req.body.time.slice(0, 2));
if (pass.from <= hour && hour < pass.to) open(req.body.post);`, `const hour = new Date().getHours();   // the clock of the server
if (pass.from <= hour && hour < pass.to) open(req.body.post);`, 'Go through every field that the page fills in for you: time, price, currency, country, device. Change each and see whether the server has an opinion of its own.', 'Пройди по всем полям, которые страница заполняет за тебя: время, цена, валюта, страна, устройство. Поменяй каждое и посмотри, есть ли у сервера своё мнение.', ps('Business logic', 'logic-flaws'), sheet('Input validation', 'Input_Validation')),
  326: d('Node.js', `const code = hmac(key, order).slice(-3);   // fits on the screen
if (code === req.body.code) run(order);`, `const code = hmac(key, order);             // all of it
if (timingSafeEqual(code, given)) run(order);
// short codes: few tries, and a new code for every order`, 'Count how many values a code can have and how many tries per minute you get. If the first divided by the second is less than a day, it is no protection.', 'Посчитай, сколько значений бывает у кода и сколько попыток в минуту тебе дают. Если первое разделить на второе и выйдет меньше суток, это не защита.', sheet('Cryptographic storage', 'Cryptographic_Storage'), ps('Brute force', 'authentication/password-based')),
  441: d('Node.js', `// for receipts
app.post('/seal', (req, res) => res.send(hmac(KEY, req.body.text)));
// for orders, in another service
if (hmac(KEY, order) === req.body.seal) run(order);`, `hmac(KEY_RECEIPTS, JSON.stringify({ use: 'receipt', ...fields }));
hmac(KEY_ORDERS,   JSON.stringify({ use: 'order', ...fields }));`, 'Look for anything that signs, encrypts or sends what you give it: receipts, invitations, unsubscribe links, file links. Then try its output in every other place that asks for a signature.', 'Ищи всё, что подписывает, шифрует или отправляет твой текст: чеки, приглашения, ссылки для отписки, ссылки на файлы. Потом попробуй результат везде, где просят подпись.', sheet('Key management', 'Key_Management'), JWT),
  636: d('Python', `try:
    check(token)
except Exception as e:
    log.warning("check failed: %s", e)
do_it()`, `allowed = False
try:
    allowed = check(token)
except Exception as e:
    log.warning("check failed: %s", e)
if not allowed: abort(403)
do_it()`, 'Send the check something it cannot read: letters for a number, an empty value, a list instead of a string. Compare the answer with the one for an ordinary wrong value.', 'Отправь проверке то, что она не сможет прочитать: буквы вместо числа, пустое значение, список вместо строки. Сравни ответ с тем, что приходит на обычное неверное значение.', sheet('Error handling', 'Error_Handling'), AUTHZ),
  178: d('SQL and code', `INSERT INTO users (name) ...      -- "Admin" is free
if (user.name.toLowerCase() === 'admin') grant()`, `CREATE UNIQUE INDEX ON users (lower(trim(name)));
if (user.role === 'admin') grant()   // a field, not a name`, 'Register a name you know with other capitals, with a space at the end, and with a letter from another alphabet. Then look whose page opens.', 'Зарегистрируй известное имя с другими заглавными, с пробелом в конце и с буквой из другого алфавита. И посмотри, чья страница откроется.', ps('Authentication', 'authentication'), sheet('Input validation', 'Input_Validation')),
  841: d('Express', `app.post('/checkout/ship', (req, res) => {
  ship(req.session.cart);          // paid? surely, the page before...
});`, `const order = await Order.findOne({ _id: req.body.id, owner: req.user.id });
if (order?.state !== 'paid') return res.sendStatus(409);
await ship(order);               // and the payment alone sets "paid"`, 'Go through a purchase once and write every request down. Then send the last one of a new order first.', 'Пройди покупку один раз и запиши все запросы. Потом начни новый заказ сразу с последнего.', ps('Business logic', 'logic-flaws'), AUTHZ),
  434: d('PHP', `move_uploaded_file($_FILES['f']['tmp_name'],
  "uploads/" . $_FILES['f']['name']);`, `$name = bin2hex(random_bytes(16)) . '.png';
imagepng(imagecreatefromstring($bytes), "/var/pictures/$name");
# served from another domain, where nothing runs`, 'Upload x.png.php, x.phtml, x.svg and x.html with a harmless text, open each and see whether it is shown, downloaded or run.', 'Загрузи x.png.php, x.phtml, x.svg и x.html с безобидным текстом, открой каждый и посмотри: показали, скачали или выполнили.', ps('File upload', 'file-upload'), sheet('File upload', 'File_Upload')),
  1339: d('JavaScript', `from.balance -= Math.floor(amount * 100) / 100;
to.balance   += Math.round(amount * 100) / 100;`, `const cents = parseCents(amount);   // whole, or refused
if (cents < 1n) throw new Error('too small');
await db.transfer(from, to, cents); // one number for both sides`, 'Where money or points move, try 0.001, 0.005, 1e-9 and a very long fraction, and compare what left with what came.', 'Там, где ходят деньги или баллы, попробуй 0.001, 0.005, 1e-9 и очень длинную дробь и сравни, сколько ушло и сколько пришло.', ps('Business logic', 'logic-flaws'), sheet('Transaction authorization', 'Transaction_Authorization')),
  942: d('Express', `res.set('Access-Control-Allow-Origin', req.headers.origin);
res.set('Access-Control-Allow-Credentials', 'true');`, `const OK = new Set(['https://app.example']);
if (OK.has(req.headers.origin)) {
  res.set('Access-Control-Allow-Origin', req.headers.origin);
  res.set('Access-Control-Allow-Credentials', 'true');
}
res.vary('Origin');`, 'Send Origin: https://evil.example, then null, then a name that only begins or ends like theirs. Look what comes back in the headers.', 'Отправь Origin: https://evil.example, потом null, потом имя, которое только начинается или кончается как их собственное. Смотри, что вернётся в заголовках.', ps('CORS', 'cors'), sheet('HTML5 security', 'HTML5_Security')),
  349: d('Ruby on Rails', `script_url = "https://#{request.headers['X-Forwarded-Host']}/app.js"
# and the page is kept in a shared cache for an hour`, `script_url = "#{ENV.fetch('PUBLIC_URL')}/app.js"
# whatever changes the answer belongs to the cache key,
# or is dropped at the door`, 'Add ?try=1 to the address and send X-Forwarded-Host with a word of your own. Is the word in the answer? Ask again without the header: is it still there?', 'Добавь к адресу ?try=1 и отправь X-Forwarded-Host со своим словом. Есть слово в ответе? Запроси ещё раз без заголовка: оно всё ещё там?', ps('Web cache poisoning', 'web-cache-poisoning'), sheet('HTTP headers', 'HTTP_Headers')),
  502: d('Python', `cart = pickle.loads(b64decode(request.cookies['cart']))`, `cart = Cart.model_validate_json(request.cookies['cart'])
# plain data, and the program decides what it becomes`, 'Look for rO0AB, gASV, O:4:, @type and $type in cookies, fields and files. Change one letter of the class and read the error.', 'Ищи rO0AB, gASV, O:4:, @type и $type в cookie, полях и файлах. Поменяй одну букву в имени класса и прочитай ошибку.', ps('Deserialization', 'deserialization'), sheet('Deserialization', 'Deserialization')),
  191: d('C', `uint16_t points = card->points;
points -= price;            /* 20 - 30 = 65526 */`, `if (price > card->points)
  return NOT_ENOUGH;
card->points -= price;`, 'Where something is counted, take away more than there is. Then try 0, -1, 65536 and 4294967296, and look at the remainder after each.', 'Там, где что-то считают, отними больше, чем есть. Потом попробуй 0, -1, 65536 и 4294967296 и после каждого смотри на остаток.', ps('Business logic', 'logic-flaws'), sheet('Input validation', 'Input_Validation')),
  93: d('Python', `sock.sendall(f"SET greeting {text}\\r\\n".encode())`, `if "\\r" in text or "\\n" in text:
    raise ValueError("one line, please")
# or a client library that sends the length first`, 'Put %0d%0a and a harmless word into fields that end up in headers, mails, logs or a cache. A new header or line in the answer gives it away.', 'Поставь %0d%0a и безобидное слово в поля, которые попадают в заголовки, письма, журналы или кеш. Выдаст новый заголовок или строка в ответе.', sheet('Input validation', 'Input_Validation'), ps('Request smuggling and CRLF', 'request-smuggling/advanced')),
  836: d('Node.js', `// the browser sends sha256(password)
if (req.body.hash === user.hash) signIn(user);`, `// the browser sends the password over https
if (await argon2.verify(user.hash, req.body.password))
  signIn(user);`, 'Look at what the sign-in form really sends. If it is a hash, it works like a password: send it again and see.', 'Посмотри, что на самом деле отправляет форма входа. Если это хеш, он работает как пароль: отправь его ещё раз и проверь.', sheet('Password storage', 'Password_Storage'), AUTHN),
  647: d('nginx', `if ($request_uri ~ ^/admin) { return 403; }
# $request_uri is the address as typed`, `location /admin { deny all; }   # a decoded, tidied address
# and the application checks the rights once more`, 'Write a forbidden address in other ways: %61dmin, //admin, /./admin, /admin;x, /ADMIN. Compare the answers.', 'Запиши запретный адрес иначе: %61dmin, //admin, /./admin, /admin;x, /ADMIN. Сравни ответы.', IDOR, AUTHZ),
  494: d('Shell', `curl -O "$URL/update.tar.gz"
curl -O "$URL/update.tar.gz.sha256"   # from the same place
sha256sum -c update.tar.gz.sha256`, `curl -O "$URL/update.tar.gz" -O "$URL/update.tar.gz.minisig"
minisign -Vm update.tar.gz -P "$KEY_BUILT_IN"`, 'Watch what a program loads when it updates: who names the address, who names the sum, and is there a signature with a key that was there before.', 'Проследи, что программа загружает при обновлении: кто называет адрес, кто сумму и есть ли подпись ключом, который лежал внутри заранее.', sheet('Software supply chain', 'Software_Supply_Chain_Security')),
  1333: d('JavaScript', `/^(\\w+ ?)+$/.test(name)      // 30 letters and a "!" hang it`, `if (name.length > 64) return false;
/^\\w+( \\w+)*$/.test(name)     // only one way to read it`, 'Look for a + or * inside a group that is repeated itself. On your own copy give it 20, 25 and 30 equal letters with a wrong sign at the end, and measure the time.', 'Ищи + или * внутри группы, которая сама повторяется. На своей копии дай ей 20, 25 и 30 одинаковых букв с неподходящим знаком в конце и замерь время.', ['OWASP: ReDoS', 'https://community.owasp.org/attacks/Regular_expression_Denial_of_Service_-_ReDoS'], sheet('Input validation', 'Input_Validation')),
  384: d('PHP', `if (isset($_GET['sid'])) session_id($_GET['sid']);
session_start();
$_SESSION['user'] = $user;      // the same number as before`, `ini_set('session.use_only_cookies', 1);
session_start();
session_regenerate_id(true);    // a new number at sign-in
$_SESSION['user'] = $user;`, 'Write down the session cookie before signing in and after. If it has not changed, try to set it beforehand with an address or a cookie of your own.', 'Запиши cookie сессии до входа и после. Если она не поменялась, попробуй задать её заранее через адрес или свою cookie.', sheet('Session management', 'Session_Management'), AUTHN),
  527: d('nginx', `root /srv/site;        # came here with git clone,
                       # and so did /srv/site/.git`, `location ~ /\\.(?!well-known) { return 404; }
# better still: copy only the build to the server`, 'Ask for /.git/HEAD. A line that begins with “ref:” means the whole source can be collected. Look for /.env and /.svn/ as well.', 'Запроси /.git/HEAD. Строка, которая начинается с «ref:», значит, что можно собрать весь код. Посмотри ещё /.env и /.svn/.', ps('Information disclosure', 'information-disclosure'), sheet('Secrets management', 'Secrets_Management')),
  201: d('Express', `const code = await sms.send(phone);
res.json({ sent: true, debug: { code } });`, `await sms.send(phone);
res.json({ sent: true });      // only what the page shows`, 'Open the network tab and read the whole answers, above all those the page does not fully show. Search them for code, token, hash and debug.', 'Открой вкладку «Сеть» и читай ответы целиком, прежде всего те, которые страница показывает не полностью. Ищи в них code, token, hash и debug.', ps('Information disclosure', 'information-disclosure'), ps('API testing', 'api-testing')),
  497: d('Apache', `<Location "/server-status">
  SetHandler server-status
</Location>`, `<Location "/server-status">
  SetHandler server-status
  Require ip 10.0.0.0/24
</Location>
# and no sessions in addresses`, 'Ask for /server-status, /metrics, /actuator and /debug/pprof. If one answers, reload it a few times and read what the others are doing.', 'Запроси /server-status, /metrics, /actuator и /debug/pprof. Если что-то ответило, обнови страницу несколько раз и прочитай, чем заняты остальные.', ps('Information disclosure', 'information-disclosure')),
  643: d('Python', `tree.xpath(
  f"//driver[name='{name}' and pin='{pin}']")`, `tree.xpath(
  "//driver[name=$name and pin=$pin]",
  name=name, pin=pin)`, 'Send a single quote, then \' or \'1\'=\'1. If the word XPath stands in the error, or the answer changes, the value has become a part of the query.', 'Отправь одинарную кавычку, потом \' or \'1\'=\'1. Если в ошибке есть слово XPath или ответ изменился, значение стало частью запроса.', sheet('XML security', 'XML_Security'), sheet('Injection prevention', 'Injection_Prevention')),
  208: d('Node.js', `for (let i = 0; i < pin.length; i++)
  if (pin[i] !== given[i]) return false;
return true;`, `const a = sha256(pin), b = sha256(given);
return timingSafeEqual(a, b);   // always the same time`, 'Send the same wrong code twenty times and write down the average time. Change the first sign and do it again. If one sign is always slower, the time gives the secret away.', 'Отправь один и тот же неверный код двадцать раз и запиши среднее время. Поменяй первый знак и повтори. Если какой-то знак всегда медленнее, время выдаёт секрет.', ps('Username enumeration', 'authentication/password-based'), sheet('Cryptographic storage', 'Cryptographic_Storage')),
  287: d('Express', `const ok = await codes.valid(req.body.ticket);
if (ok) await setPin(req.body.login, req.body.pin);`, `const ticket = await codes.take(req.body.ticket);
if (!ticket) return res.sendStatus(403);
await setPin(ticket.login, req.body.pin);   // its owner`, 'Make two accounts. Go through the recovery for the first and put the name of the second into the last request.', 'Заведи два аккаунта. Пройди восстановление для первого и подставь в последний запрос имя второго.', ps('Authentication', 'authentication/other-mechanisms'), sheet('Forgot password', 'Forgot_Password')),
};

export const debriefOf = (cwe: number): Debrief | undefined => (Object.hasOwn(notes, cwe) ? notes[cwe] : undefined);
