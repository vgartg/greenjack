import type { Text } from '../ui/i18n';

export type DocId = 'terms' | 'privacy' | 'consent' | 'publish';
export const DOCS: DocId[] = ['terms', 'privacy', 'consent', 'publish'];

export interface Doc {
  title: Text;
  /** A heading and what is under it. */
  parts: [Text, ...Text[]][];
}

const e = (en: string, ru: string): Text => ({ en, ru });

/** One place for the contact, so that it is the same in every document. */
const WHO = e(
  'the author of Greenjack, a private person, github.com/vgartg (“the operator”)',
  'автор Greenjack, физическое лицо, github.com/vgartg (далее — оператор)',
);
const CONTACT = e('Write to the operator: an issue at github.com/vgartg/greenjack. Do not put personal details into it, a request to get in touch is enough.', 'Написать оператору: обращение на github.com/vgartg/greenjack. Личные данные туда не пиши, хватит просьбы связаться.');
const SITE = 'https://greenjack.onrender.com';

const DATA = e(
  'the name you choose; a hash of the password and of the recovery code (the password itself is not stored); if you sign in with GitHub, the number and the name of the account there; progress in missions, hints opened, results of shifts of the day, awards; missions you have made; the day the account was made; what you have agreed to and when; hashes of the keys of open sessions.',
  'имя, которое ты выбираешь; хеш пароля и хеш кода восстановления (сам пароль не хранится); если ты входишь через GitHub — номер и имя аккаунта там; прогресс в миссиях, открытые подсказки, результаты смен дня, достижения; миссии, которые ты сделал; день создания аккаунта; на что и когда ты согласился; хеши ключей открытых сессий.',
);

export const docs: Record<DocId, Doc> = {
  terms: {
    title: e('User agreement', 'Пользовательское соглашение'),
    parts: [
      [
        e('What this is', 'О чём это'),
        e(`Greenjack (${SITE}) is a free training game about web security. This agreement is between you and ${WHO.en}. Creating an account means accepting it. You can play without an account, too.`, `Greenjack (${SITE}) — бесплатная учебная игра о веб-безопасности. Соглашение заключают ты и ${WHO.ru}. Создавая аккаунт, ты его принимаешь. Играть можно и без аккаунта.`),
      ],
      [
        e('Only the toy may be broken', 'Ломать можно только игрушку'),
        e('Every city, server and person in the game is made up, and everything you attack runs inside your own browser. What you learn here may only be used on systems that are yours or whose owner has allowed it in writing. Breaking into others is a crime, in Russia under articles 272 to 274.1 of the Criminal Code.', 'Все города, серверы и люди в игре выдуманы, а всё, что ты взламываешь, работает внутри твоего браузера. Применять навыки можно только к своим системам или с письменного разрешения владельца. Взлом чужого — преступление, в России это статьи 272–274.1 УК РФ.'),
        e('The real site of the game is not a part of the game. If you find a hole in it, please report it and do not use it.', 'Сам сайт игры частью игры не является. Если найдёшь дыру в нём, сообщи о ней и не пользуйся ею.'),
      ],
      [
        e('The account', 'Аккаунт'),
        e('You need to be at least 14. If you are younger, a parent has to make the account. Keep the password and the recovery code to yourself: without them nobody can give the account back to you.', 'Тебе должно быть не меньше 14 лет. Если меньше, аккаунт создаёт родитель. Береги пароль и код восстановления: без них вернуть аккаунт не сможет никто.'),
        e('The name must not insult anybody, advertise, or pass for another person.', 'Имя не должно оскорблять, рекламировать или выдавать тебя за другого человека.'),
      ],
      [
        e('Missions you make', 'Миссии, которые ты делаешь'),
        e('You are responsible for the title and the description. Not allowed: insults, hatred, sexual content, other people’s personal data, advertising, links and contacts, and anything against the law.', 'За название и описание отвечаешь ты. Нельзя: оскорбления, вражда, сексуальный контент, чужие личные данные, реклама, ссылки и контакты, всё, что нарушает закон.'),
        e('You let the operator store such a mission and show it to other players, free of charge, until you delete it or the account. The operator may refuse to put a mission on the list, take it down or delete it.', 'Ты разрешаешь оператору бесплатно хранить миссию и показывать её другим игрокам, пока не удалишь её или аккаунт. Оператор вправе не брать миссию в список, скрыть или удалить её.'),
      ],
      [
        e('Fair play', 'Честная игра'),
        e('The server repeats every run before it counts. Results made by somebody else or by tampering may be removed, and an account that attacks the site or other players may be closed.', 'Сервер повторяет каждый заезд, прежде чем засчитать. Чужие и подделанные результаты могут быть убраны, а аккаунт, с которого атакуют сайт или других игроков, закрыт.'),
      ],
      [
        e('No promises', 'Без гарантий'),
        e('The game is given as it is. The server may be slow, be down or lose data, and the game may change or end. Within the limits of the law the operator does not answer for losses from that. Nothing is sold here.', 'Игра предоставляется как есть. Сервер может работать медленно, не работать или потерять данные, игра может измениться или закрыться. В пределах закона оператор не отвечает за убытки от этого. Здесь ничего не продаётся.'),
      ],
      [
        e('Changes and the end', 'Изменения и прекращение'),
        e('If the agreement changes in substance, you are asked again the next time you come. You can end it at any moment by deleting the account on its page. The law of the Russian Federation applies.', 'Если соглашение изменится по существу, при следующем визите тебя спросят снова. Закончить его можно в любой момент: удали аккаунт на его странице. Применяется право Российской Федерации.'),
        CONTACT,
      ],
    ],
  },
  privacy: {
    title: e('Personal data policy', 'Политика обработки персональных данных'),
    parts: [
      [e('Who and where', 'Кто и где'), e(`This policy is about ${SITE}. The data is processed by ${WHO.en}.`, `Политика относится к ${SITE}. Данные обрабатывает ${WHO.ru}.`), CONTACT],
      [
        e('What is stored', 'Что хранится'),
        e(`For an account: ${DATA.en}`, `Для аккаунта: ${DATA.ru}`),
        e('No e-mail, phone number, real name or payment data is asked for. Please do not use your real name as the name in the game.', 'Почту, телефон, настоящее имя и платёжные данные игра не спрашивает. Не используй настоящее имя в качестве имени в игре.'),
        e('Without an account nothing about you is stored on the server. Progress, language, theme and sound are kept in your browser.', 'Без аккаунта на сервере о тебе ничего не хранится. Прогресс, язык, тема и звук лежат в твоём браузере.'),
      ],
      [
        e('Your address on the network', 'Твой сетевой адрес'),
        e('The IP address is held in the memory of the server for up to an hour, to slow down those who guess passwords. It is not written to the database. The hosting company keeps technical logs of its own.', 'IP-адрес держится в памяти сервера до часа, чтобы замедлять подбор паролей. В базу он не пишется. Хостинг ведёт собственные технические журналы.'),
      ],
      [
        e('Cookies', 'Файлы cookie'),
        e('One cookie keeps you signed in, one more lives for some minutes while you sign in with GitHub. Both are needed for that and for nothing else. There are no counters, no advertising and no other people’s scripts.', 'Одна cookie держит вход, ещё одна живёт несколько минут во время входа через GitHub. Обе нужны только для этого. Счётчиков, рекламы и чужих скриптов нет.'),
      ],
      [
        e('What for and on what grounds', 'Зачем и на каком основании'),
        e('To let you in, to keep your progress, to check results, and to show the rating. The grounds are your consent and the user agreement. Your name is shown to others only with a consent of its own.', 'Чтобы пускать тебя в аккаунт, хранить прогресс, проверять результаты и показывать рейтинг. Основания — твоё согласие и пользовательское соглашение. Имя видят другие только по отдельному согласию.'),
        e('What is done with the data: it is collected, recorded, stored, changed, used, shown to others if you have agreed to that, and deleted, by computer.', 'Что делается с данными: сбор, запись, хранение, изменение, использование, показ другим при твоём согласии, удаление, с помощью компьютера.'),
      ],
      [
        e('Where the servers are', 'Где стоят серверы'),
        e('The site runs at Render and the database at Neon, both in Frankfurt, Germany. So the data crosses the border of Russia. Both companies process it on the operator’s behalf. If you sign in with GitHub, GitHub (USA) learns that you do. The data is given to nobody else, unless the law demands it.', 'Сайт работает у Render, база — у Neon, оба во Франкфурте, Германия. Значит, данные пересекают границу России. Обе компании обрабатывают их по поручению оператора. Если ты входишь через GitHub, то GitHub (США) узнаёт об этом. Больше данные не передаются никому, кроме случаев, когда этого требует закон.'),
      ],
      [
        e('How long', 'Сколько'),
        e('As long as there is an account. When you delete it, all of this leaves the database at once, and backups of the database within 30 days.', 'Пока есть аккаунт. Когда ты его удаляешь, всё это сразу исчезает из базы, а из её резервных копий — в течение 30 дней.'),
      ],
      [
        e('Your rights', 'Твои права'),
        e('You can see all of it on the page of the account, change the name, hide the name, and delete everything with one key. That also takes back your consent. You may ask the operator what is processed, and complain to Roskomnadzor or a court.', 'Всё это видно на странице аккаунта: там можно сменить имя, скрыть его и удалить всё одной кнопкой. Удаление означает и отзыв согласия. Можно спросить оператора, что обрабатывается, и пожаловаться в Роскомнадзор или суд.'),
      ],
      [
        e('How it is guarded', 'Как защищено'),
        e('The connection is encrypted, passwords are hashed with scrypt, sessions and codes are stored as hashes, attempts are limited, and only the operator can get into the database.', 'Соединение зашифровано, пароли хешируются scrypt, сессии и коды хранятся хешами, число попыток ограничено, доступ к базе есть только у оператора.'),
      ],
    ],
  },
  consent: {
    title: e('Consent to the processing of personal data', 'Согласие на обработку персональных данных'),
    parts: [
      [
        e('I agree', 'Я согласен'),
        e(`By ticking the box I freely, by my own will and in my own interest, allow ${WHO.en} to process my personal data on ${SITE}.`, `Ставя отметку, я свободно, своей волей и в своём интересе разрешаю обработку моих персональных данных на ${SITE}. Данные обрабатывает ${WHO.ru}.`),
      ],
      [e('Which data', 'Какие данные'), e(`These: ${DATA.en}`, `Такие: ${DATA.ru}`)],
      [e('What for', 'Для чего'), e('To keep the account, save the progress, check results and protect the account from break-ins.', 'Чтобы вести аккаунт, сохранять прогресс, проверять результаты и защищать аккаунт от взлома.')],
      [
        e('What is done', 'Что с ними делают'),
        e('Collecting, recording, organising, storing, updating, using, handing over to those who keep the servers (Render and Neon, Frankfurt, Germany), blocking, deleting. By computer. I know that the servers are outside Russia.', 'Сбор, запись, систематизация, хранение, уточнение, использование, передача тем, кто содержит серверы (Render и Neon, Франкфурт, Германия), блокирование, удаление. С помощью компьютера. Мне известно, что серверы находятся за пределами России.'),
      ],
      [
        e('Until when', 'До какого времени'),
        e('Until I delete the account or take the consent back. Deleting the account on its page does both at once. I can also write to the operator.', 'Пока я не удалю аккаунт или не отзову согласие. Удаление аккаунта на его странице означает и то и другое. Можно и написать оператору.'),
        CONTACT,
      ],
    ],
  },
  publish: {
    title: e('Consent to show my data to everybody', 'Согласие на распространение персональных данных'),
    parts: [
      [
        e('It is up to you', 'Это по желанию'),
        e('This is a separate consent and the game works without it. Then the tables say “a player” instead of your name, and nobody can open your page.', 'Это отдельное согласие, игра работает и без него. Тогда в таблицах вместо имени написано «игрок», а твою страницу никто не откроет.'),
      ],
      [
        e('I agree', 'Я согласен'),
        e(`I, the player whose name is in this account, allow ${WHO.en} to show the data below to anybody at ${SITE}. I can be reached through the account.`, `Я, игрок, чьё имя указано в этом аккаунте, разрешаю показывать перечисленное ниже всем посетителям ${SITE}. Данные обрабатывает ${WHO.ru}. Связаться со мной можно через аккаунт.`),
      ],
      [
        e('Which data', 'Какие данные'),
        e('General data: the name in the game. Together with it: lamps and rank, results of shifts of the day, awards with their dates, the month the account was made, missions on the public list. No special or biometric data.', 'Общие данные: имя в игре. Вместе с ним: лампы и звание, результаты смен дня, достижения с датами, месяц создания аккаунта, миссии из общего списка. Специальных и биометрических данных нет.'),
      ],
      [e('What for', 'Для чего'), e('For the rating, the table of the day, the page of the player and the name under the missions I have made.', 'Для рейтинга, таблицы дня, страницы игрока и подписи под миссиями, которые я сделал.')],
      [
        e('Conditions', 'Условия'),
        e('I set no further bans or conditions. The data may be read on the site by anybody.', 'Дополнительных запретов и условий не устанавливаю. Читать эти данные на сайте может кто угодно.'),
      ],
      [
        e('Until when', 'До какого времени'),
        e('Until I take it back: one tick on the page of the account, and the name and the page are hidden at once.', 'Пока я не отзову согласие: одна отметка на странице аккаунта, и имя и страница сразу скрываются.'),
      ],
    ],
  },
};
