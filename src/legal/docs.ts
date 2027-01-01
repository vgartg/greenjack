import type { Text } from '../ui/i18n';
import type { DocId } from './titles';


export interface Doc {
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
  'the name you choose; a hash of the password and of the recovery code (the password itself is not stored); if you sign in with GitHub, the number and the name of the account there; progress in missions, hints opened, results of shifts of the day, awards; missions you have made; which missions of other players you have got through and what you think of them; letters you send to the author of the game while signed in; the day the account was made; what you have agreed to and when; hashes of the keys of open sessions.',
  'имя, которое ты выбираешь; хеш пароля и хеш кода восстановления (сам пароль не хранится); если ты входишь через GitHub — номер и имя аккаунта там; прогресс в миссиях, открытые подсказки, результаты смен дня, достижения; миссии, которые ты сделал; какие миссии других игроков пройдены и твоя оценка этих миссий; письма автору игры, отправленные из аккаунта; день создания аккаунта; на что и когда ты согласился; хеши ключей открытых сессий.',
);

export const docs: Record<DocId, Doc> = {
  fiction: {
    parts: [
      [
        e('Cities and people', 'Города и люди'),
        e('There are no such cities as Veresk, Solonets, Kremen, Zlatov, Zaton, Zarnitsa, Polyn, Yasen and Gromada. Their streets, services, newspapers, companies and police are invented. So are all the characters, their names, faces and voices, and everything that happens to them.', 'Городов Вереск, Солонец, Кремень, Златов, Затон, Зарница, Полынь, Ясень и Громада не существует. Их улицы, службы, газеты, компании и полиция выдуманы. Выдуманы и все персонажи: имена, лица, голоса и всё, что с ними происходит.'),
        e('Any resemblance to real people, living or dead, to real places, organisations, products or events is accidental.', 'Любые совпадения с реальными людьми, живыми или умершими, с реальными местами, организациями, продуктами и событиями случайны.'),
      ],
      [
        e('What the game is for', 'Для чего игра'),
        e('Greenjack teaches web security. Every mission shows one known type of mistake from the public CWE list, and after it the game asks how to fix the code. The point is to recognise such mistakes in your own projects and to close them.', 'Greenjack учит веб-безопасности. Каждая миссия показывает один известный тип ошибки из открытого списка CWE, а после неё игра спрашивает, как исправить код. Смысл в том, чтобы узнавать такие ошибки в своих проектах и закрывать их.'),
        e('The servers, the traffic lights and the network are simulated by a program in your browser. Commands from the game go to no real system, and the addresses in it end in “.test”, a name that is reserved for examples and leads nowhere.', 'Серверы, светофоры и сеть имитирует программа в твоём браузере. Команды из игры не уходят ни в какую настоящую систему, а адреса в ней заканчиваются на «.test»: это имя отведено для примеров и никуда не ведёт.'),
      ],
      [
        e('What it does not call for', 'К чему она не призывает'),
        e('The story is about getaways, smuggling and break-ins because that makes a good game. It is not an instruction and not an invitation to break the law. Do not repeat any of it on the road, with other people’s systems or with real traffic lights: people can die there.', 'В сюжете есть погони, контрабанда и взломы, потому что так интереснее играть. Это не инструкция и не призыв нарушать закон. Не повторяй ничего из этого на дороге, с чужими системами и с настоящими светофорами: там могут погибнуть люди.'),
        e('Test only what belongs to you, or what its owner has allowed you to test in writing. Good legal places are bug bounty programmes, CTF contests and a server of your own.', 'Проверяй только то, что принадлежит тебе, или то, на что владелец дал письменное разрешение. Законно тренироваться можно в программах bug bounty, на соревнованиях CTF и на собственном сервере.'),
      ],
      [
        e('If something looks like you', 'Если что-то похоже на тебя'),
        e('If a name or a detail in the game happens to match a real person or company and that bothers you, write, and it will be changed.', 'Если имя или деталь в игре случайно совпали с реальным человеком или компанией и это мешает, напиши, и я это поменяю.'),
        CONTACT,
      ],
    ],
  },
  terms: {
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
        e('The name in the game and the results are seen by everybody: in the rating, in the tables of the day and of the week, on your page and under missions on the list. That is a part of the game. You can hide them with one tick on the page of the account.', 'Имя в игре и результаты видны всем: в рейтинге, в таблицах дня и недели, на твоей странице и под миссиями из общего списка. Это часть игры. Скрыть их можно одной отметкой на странице аккаунта.'),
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
        e('The voices', 'Голоса'),
        e('The characters are invented, and their voices are made by neural networks (ESpeech, Qwen3-TTS and Supertonic 3 by Supertone). No real person is speaking.', 'Персонажи выдуманы, а их голоса созданы нейросетями (ESpeech, Qwen3-TTS и Supertonic 3 от Supertone). Реальных людей в записях нет.'),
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
    parts: [
      [e('Who and where', 'Кто и где'), e(`This policy is about ${SITE}. The data is processed by ${WHO.en}.`, `Политика относится к ${SITE}. Данные обрабатывает ${WHO.ru}.`), CONTACT],
      [
        e('What is stored', 'Что хранится'),
        e(`For an account: ${DATA.en}`, `Для аккаунта: ${DATA.ru}`),
        e('No e-mail, phone number, real name or payment data is asked for. Please do not use your real name as the name in the game.', 'Почту, телефон, настоящее имя и платёжные данные игра не спрашивает. Не используй настоящее имя в качестве имени в игре.'),
        e('Without an account nothing that says who you are is stored on the server, unless you write it into a letter yourself. Progress, the mission you are in with its console, language, theme and sound are kept in your browser.', 'Без аккаунта на сервере нет ничего, что говорит, кто ты, если только ты не напишешь это в письме. Прогресс, открытая миссия вместе с консолью, язык, тема и звук лежат в твоём браузере.'),
        e('A letter to the author of the game (“Something is wrong”) holds what you have written, the mission, the language, the browser and the size of its window, and the name in the game if you are signed in. The contact for an answer and the last commands are only there if you add them. The contact is used to answer you and for nothing else.', 'В письме автору игры («Что-то не так») хранится написанное тобой, миссия, язык, браузер и размер его окна, а если ты в аккаунте, то и имя в игре. Контакт для ответа и последние команды попадают туда, только если ты их добавишь. Контакт нужен, чтобы ответить тебе, и больше ни для чего.'),
        e('The server counts how many browsers have opened a mission, started it, taken a hint and got through it. These are bare numbers per day: no name, address or number of a browser is stored with them. Your browser remembers what it has already reported.', 'Сервер считает, сколько браузеров открыло миссию, начало её, взяло подсказку и прошло. Это просто числа за день: ни имя, ни адрес, ни номер браузера с ними не хранятся. О чём уже сообщено, помнит твой браузер.'),
      ],
      [
        e('Your address on the network', 'Твой сетевой адрес'),
        e('The IP address is held in the memory of the server for up to an hour, to slow down those who guess passwords. It is not written to the database. The hosting company keeps technical logs of its own.', 'IP-адрес держится в памяти сервера до часа, чтобы замедлять подбор паролей. В базу он не пишется. Хостинг ведёт собственные технические журналы.'),
      ],
      [
        e('Cookies', 'Файлы cookie'),
        e('One cookie keeps you signed in, one more lives for some minutes while you sign in with GitHub. Both are needed for that and for nothing else. There are no counters of other companies, no advertising and no other people’s scripts.', 'Одна cookie держит вход, ещё одна живёт несколько минут во время входа через GitHub. Обе нужны только для этого. Чужих счётчиков, рекламы и чужих скриптов нет.'),
      ],
      [
        e('What for and on what grounds', 'Зачем и на каком основании'),
        e('To let you in, to keep your progress, to check results, and to show the rating. The grounds are your consent and the user agreement. The name in the game and the results are shown to all visitors until you hide them in the account.', 'Чтобы пускать тебя в аккаунт, хранить прогресс, проверять результаты и показывать рейтинг. Основания — твоё согласие и пользовательское соглашение. Имя в игре и результаты видят все посетители, пока ты не скроешь их в аккаунте.'),
        e('What is done with the data: it is collected, recorded, stored, changed, used, shown to visitors of the site (the name in the game and the results), and deleted, by computer.', 'Что делается с данными: сбор, запись, хранение, изменение, использование, показ посетителям сайта (имя в игре и результаты), удаление, с помощью компьютера.'),
      ],
      [
        e('Where the servers are', 'Где стоят серверы'),
        e('The site runs at Render and the database at Neon, both in Frankfurt, Germany. So the data crosses the border of Russia. Both companies process it on the operator’s behalf. If you sign in with GitHub, GitHub (USA) learns that you do. Once a day, if something has changed, an encrypted copy of the database goes to a closed storage at GitHub. Only the operator has the key, so GitHub cannot read it. The data is given to nobody else, unless the law demands it.', 'Сайт работает у Render, база — у Neon, оба во Франкфурте, Германия. Значит, данные пересекают границу России. Обе компании обрабатывают их по поручению оператора. Если ты входишь через GitHub, то GitHub (США) узнаёт об этом. Раз в день, если что-то изменилось, зашифрованная копия базы уходит в закрытое хранилище на GitHub. Ключ есть только у оператора, поэтому прочитать её GitHub не может. Больше данные не передаются никому, кроме случаев, когда этого требует закон.'),
      ],
      [
        e('How long', 'Сколько'),
        e('As long as there is an account. When you delete it, all of this leaves the database at once, and backups of the database within 30 days. Letters are deleted with the account, and after a year at the latest. To have a letter sent without an account deleted, write to the operator.', 'Пока есть аккаунт. Когда ты его удаляешь, всё это сразу исчезает из базы, а из её резервных копий — в течение 30 дней. Письма удаляются вместе с аккаунтом и в любом случае через год. Чтобы удалить письмо, отправленное без аккаунта, напиши оператору.'),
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
    parts: [
      [
        e('I agree', 'Я согласен'),
        e(`By ticking the box I freely, by my own will and in my own interest, allow ${WHO.en} to process my personal data on ${SITE}.`, `Ставя отметку, я свободно, своей волей и в своём интересе разрешаю обработку моих персональных данных на ${SITE}. Данные обрабатывает ${WHO.ru}.`),
      ],
      [e('Which data', 'Какие данные'), e(`These: ${DATA.en}`, `Такие: ${DATA.ru}`)],
      [e('What for', 'Для чего'), e('To keep the account, save the progress, check results, show the rating, answer letters and protect the account from break-ins.', 'Чтобы вести аккаунт, сохранять прогресс, проверять результаты, показывать рейтинг, отвечать на письма и защищать аккаунт от взлома.')],
      [
        e('What is done', 'Что с ними делают'),
        e('Collecting, recording, organising, storing, updating, using, showing the name in the game and the results to visitors of the site, handing over to those who keep the servers (Render and Neon, Frankfurt, Germany) and the encrypted backups (GitHub, USA), blocking, deleting. By computer. I know that the servers are outside Russia.', 'Сбор, запись, систематизация, хранение, уточнение, использование, показ имени в игре и результатов посетителям сайта, передача тем, кто содержит серверы (Render и Neon, Франкфурт, Германия) и зашифрованные резервные копии (GitHub, США), блокирование, удаление. С помощью компьютера. Мне известно, что серверы находятся за пределами России.'),
      ],
      [
        e('Until when', 'До какого времени'),
        e('Until I delete the account or take the consent back. Deleting the account on its page does both at once. I can also write to the operator.', 'Пока я не удалю аккаунт или не отзову согласие. Удаление аккаунта на его странице означает и то и другое. Можно и написать оператору.'),
        CONTACT,
      ],
    ],
  },
};
