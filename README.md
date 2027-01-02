# Greenjack

A browser game for practising web security. You get a live map of an imaginary city, break into its traffic lights, bridges, trams, cameras and police radio, and use them to get one orange car and whoever sits in it from A to B. Then you pick the code change that would have stopped you, and read in the morning paper what the residents made of it.

Play it: https://greenjack.onrender.com (with accounts) or https://vgartg.github.io/greenjack/ (without).

![Twenty seconds of it: a request for one's own light, the same request for somebody else's, green all the way, and the fix](docs/greenjack.gif)

The same clip as a video: [greenjack.mp4](docs/greenjack.mp4).

The cities, their servers and the radio bus are simulated inside the page. `curl` in the game console never touches the network, and the hosts end in `.test`, which does not exist on the internet. The interface is in English and Russian, dark by default, with a light theme a click away.

## How a mission goes

![A chase in Zaton](docs/screenshots/board.png)

1. Read the task. It gives you an address or two and no more than that.
2. Look around with the console (`curl`, `fuzz`, `jwt`, `crc`, `sniff`) or the request form, and find the hole.
3. Make one thing obey with your own request. From then on a click on the map repeats that request for another junction, bridge or street.
4. Send the car. In most missions it must not stop, in a chase it may stop but must not be caught.
5. Choose the right fix out of three and read why the other two leave the hole open.

A mission has three lamps: the car has arrived, the operators have not noticed, no hints were used. The operators watch a gauge. Every switched light, every refused request and every order repeated over and over moves it up, and past its mark they have noticed. Pointing at the gauge tells what its marks mean and what has moved it lately. The operators also act. They say on the radio which junction they are going to look at, and a light costs double there. Past 50% they follow the player's line from relay to relay, and the player gets away with `/vpn` in the console: it lists the networks they are searching and four machines, and the way out is a machine outside those networks. Three seconds without control follow. Whoever is found loses the computer, and the car goes back to its gate. Past 80% they change the keys, and the same request opens everything again, because nobody has closed the hole. The first town has only the looking. Choosing the fix costs and earns nothing. On the other side, where you defend, the second lamp is for closing the hole at the first try. A lost lamp can be earned back by playing the mission again from memory. Lamps give ranks. Towns are sorted into four levels, from no experience at all to a job in security; the first town of every level is open from the start, and enough finished missions open the next ones. The rating in the menu shows the five players with the most lamps, and a page with the first twenty; everybody below sees only their own count. Names appear there, as in the table of the day, unless their owner has hidden them in the account.

After a mission there is a debrief: your own request, the same kind of hole in ordinary code with and without the bug, how to look for it, and where to read more. The skill map shows ten kinds of holes as streets and the missions as junctions on them: what is practised, what was done with hints, and which mission comes next. The player's page has the same map and 29 awards.

![The skill map](docs/screenshots/skills.png) Others can open the page unless it is hidden; its address is a random string, which the owner can change.

Somebody who opens the game for the first time gets one ready request and a button. The light switches, the car goes, and what it was is explained afterwards.

The city runs at half, normal or double speed. Sound is off until you turn it on, and the loudspeaker key opens a fader whose lowest point is silence. With it the passengers speak, each in a voice of their own; without it their lines are typed out while the portrait moves its lips.

Hints follow what you have already done in the console or the request form, so the next one is about the step you are stuck on.

| City | Missions | What is new |
|---|---|---|
| Veresk | 10 | the basics: default passwords, IDOR, SQL injection, JWT, SSRF |
| Solonets | 10 | backups, headers, cookies, brute force, NoSQL, shell, XSS, prototype pollution |
| Kremen | 8 | chains: one hole is not enough; a session that outlives signing out |
| Zlatov | 9 | robberies, with patrol cars that hunt you: a check that fails open, a key in the address, a forged payment message, two spellings of one name |
| Zaton | 11 | a formula that runs as code; road boards, police radio, drawbridges, a substation, rubbish trucks and a garage to hide in |
| Zarnitsa | 7 | newer trouble: an AI helper that takes orders from strangers, GraphQL batches, races, web cache deception, a planted package |
| Polyn | 7 | money and files: tolls with rounding, uploads, CORS, cache poisoning, deserialization |
| Yasen | 7 | an old town with steel posts, tram points and cameras: a skipped step in a workflow, IDOR, a checksum instead of a signature, a cut-down MAC, a method override, a signing oracle |
| Gromada | 7 | a big city with roundabouts, one-way streets and lorries: an integer that runs below zero, line breaks in a protocol, a hash taken for a password, an update without a signature, ReDoS, session fixation |
| The other side | 20 | you are the one who was hacked: logs, a patch, and somebody who tries to get past it |

Roundabouts in Gromada have no lights. Rook gives way to whoever is going round, and that does not count as a stop. Against the arrows of a one-way street nobody drives, the patrols included, which is worth knowing in a chase. Where the lights are out, cars give way to the right.

From the third town on, main streets have two, three or four lanes each way. There are taxis, buses that pull into their stops, and ambulances. Now and then a car breaks down on a wide street and stands with its hazard lights on, so the others squeeze past in the next lane, and sometimes two cars collide by accident. In about half of the attempts without a chase a police car is driving round the town, and a light that changes near it is noticed sooner.

Three missions begin with an ambush. A cash van, a motorcade or a prison bus comes into town first, and a light dashed line shows the way it is going to take. Boards, bridges, trucks and a word on the radio change that way. When it leads past the crew, they take over, and then the orange car leaves with the usual chase behind it.

![A motorcade on its way, and the crew that waits for it](docs/screenshots/ambush.png)

![A roundabout in Gromada](docs/screenshots/gromada.png)

Yasen has its own three devices. Steel posts go down for ten seconds and stop a patrol when they come up behind you. A tram sent round the corner stands across the junction. Cameras know the orange car, so they have to show a recording while it passes, and a Cameras tab next to the map shows what the operators see.

Three towns end with a big job: a chain of three or four holes, a plan whose steps are ticked off, and a drive that works differently from all others. In Zarnitsa the car tows a safe, which swings out on corners and knocks over the patrols behind it, and the cable holds for a minute. In Polyn it has to drive up the ramp of a lorry while the lorry is rolling through the town. In Gromada the drawbridges open slowly, and a fast car can jump over the gap.

In three missions a camera hangs over the street. Before the start a click on a street closes it for the car, which then takes another way. Some cameras can be made to show a recording, and some cannot be reached at all.

Zlatov has two ways to draw patrols off. With the guard of a junction off, everybody gets green at once: two cars meet, the street jams, and the two nearest patrols have to go there. An orange taxi can be ordered as a double, and a patrol loses twelve seconds on its papers.

![An accident draws two patrols away](docs/screenshots/chase.png)

Zaton shows its devices one at a time, then two together, and ends with missions that can be won in several ways. Hints there belong to a way: you pick a direction and open hints for that one only, and the others stay a secret.

![Hints for three ways](docs/screenshots/ways.png)

## The story

Rook drives an orange car for people who would rather not be seen: a card player with five aces, a minister in a wig, a witness, a singer who wants a melon. Each mission has another passenger with a portrait and a few words to say. About once in every town it is the Client, who pays and wears a mask. You are the accomplice nobody has ever met, and from Zlatov on there is a crew and a safe with eight locks. The portraits are drawn by the page as well, from a short description in `src/story/cast.ts`.

The voices are made by neural networks and not by actors. Every character was described in words, age, timbre and manner, and [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) made a voice out of that. The Russian lines are spoken in it by [ESpeech](https://huggingface.co/ESpeech/ESpeech-TTS-1_RL-V2), with the stress of every word set by [RUAccent](https://huggingface.co/ruaccent/accentuator-v2). Most of the English ones come from Qwen3-TTS itself, and a few are still by [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). The clips lie in `public/voices` and are loaded one at a time, only with the sound on.

Under the map runs the radio: the patrols, the control room, people in the street and Rook. They talk about what is happening on the map at that moment. The lines lie in `src/chat`, one per row in both languages, and come after the map has been loaded. A click on the line opens what was said before.

The town remembers finished missions. A van, some cones, a poster or a guard stands where it happened, and a click tells what people say about it. Each mission also gets into the local paper: every town has one of its own, with a nameplate, a weather box, news in brief from earlier issues, letters and notices. The articles lie in `src/press` and are loaded when the paper is opened. The pictures are drawn by the page in perspective, there are no image files.

![The morning paper](docs/screenshots/paper.png)

## Sandbox

Any town, open or not, without a goal. Every light and device obeys at once. You choose the time of day, the traffic, the patrols and the route, and can give orders to the whole town: a green wave, a jam, or lights out. Nothing there is counted.

![The sandbox](docs/screenshots/sandbox.png)

## The other side

Here the car has already got through at night, and you have the logs: web server, sign-ins, signals, cameras. Filter them, answer the questions by pointing at the line that proves it, then choose the patch and have it tried. Who tries it depends on the case: the thief who wants more, hired testers, a copycat with a script from a forum, a reward for whoever gets in, or a test bench where the recorded requests are played back. The requests run against your patched code. If the patch is too weak the car gets through again, and if it is too strict the people on duty are locked out, which is just as bad. Only the first patch you have tried counts for the lamp.

The twenty cases have four levels. In the seven easy ones there is one hole, and the game says which log to read. In the seven medium ones you choose the log yourself. The four hard ones, stored XSS, a shared cache, a race between two servers and SSRF with a name that changes its address, need several changes at once, and nobody explains why a patch has failed. The last two have a star: request smuggling between two servers and a polluted prototype. There the report only counts the attacks that got through.

![Reading the logs](docs/screenshots/logs.png)

## Pages about the holes

`/vuln/` has a page for every kind of hole in the game, in English and Russian: what it is, a request of an attacker, the mistake in code and the corrected code, how to check a site of your own, and the missions where it can be tried. They are plain HTML made with the build (`site/vulns.ts` from the texts in `src/vulns` and `src/debrief.ts`), together with `sitemap.xml` and `robots.txt`.

## The garage

Passengers pay for missions in game dollars. The fee depends on the town, and the second and the third lamp add half of it each. The money is worked out from the lamps, so it cannot be lost, and lamps are never spent. It buys things that change nothing but the looks: paint, stripes, a duck for the roof, light below the car, banknotes flying out behind, horns, furniture. They can be tried on first. The map shows the car the way it has been dressed.

## Shift of the day

Every day at midnight UTC there is a new route and a new hole, the same for everybody, made from the date. The clock starts when you open the shift and stops when the car arrives, and every hint costs five minutes. Signed-in players get into the table of the day, and a name can be hidden in the account. The last seven days can still be played without the clock.

The server keeps the time itself and replays your requests against its own copy of the mission, so a result without the hack is refused. The number of hints is what the page reports, so that part is a matter of honour.

## Mission of the week

A hard one, from Monday to Monday (UTC), the same for everybody. An office gives out passes, the crew site lets nobody in without one, and each has a hole of its own. Then the car has to get away from a patrol. The locks, the holes, the town and the route are put together from the number of the week, and a test walks through two years of them to see that every one can be won. There is no clock: the list shows who got through and when. There are three awards for these missions and five for the shifts.

## Missions by players

In the editor you pick a town, draw a route across the map, and choose the hole, the time of day and the patrols. A mission can be shared only after its author has driven through it, and the server repeats that run before it gives out a link.

A mission is put together from parts of the game, so there is no code of strangers in it, only a title and a description. Those are plain text, and links, contacts and rude words are refused. A new mission opens by its link alone. To get on the public list it has to be approved by me, and three complaints from different players take down one that nobody has approved.

Whoever has got through can say that they liked it and how hard it was. There is no way to vote a mission down: what is wrong with it goes to me in a complaint or a letter, and the author does not see it. One mission at a time can be the mission of the week.

Every mission has an address, `/go/<id>` (on the static copy `#go/<id>`), and a key under its title copies it. It opens that mission straight away, in a closed town too, which is handy under an article or a video about that kind of hole.

A link to a mission or to a player's page shows a card with its own title, text and a picture of the town in messengers.

![The editor](docs/screenshots/editor.png)

## About the holes

The holes are real code, not a list of accepted answers. The login page builds a query string and runs it through a small SQL engine, so `UNION SELECT` works there as well as a comment. Tokens are signed with an actual HMAC. If you find a way in that I did not think of, it counts.

![Choosing a fix](docs/screenshots/fix.png)

## Running it

Needs Node 22.

```
npm install
npm run dev      # http://localhost:5173, no accounts
npm test
npm run build    # page in dist/, server in build/
```

The server needs Postgres:

```
DATABASE_URL=postgres://user:password@localhost/greenjack npm start    # http://localhost:8787
```

It creates its tables on the first start. If you run a copy of your own, rewrite the documents in `src/legal`, they name me as the operator, and put your own name and GitHub number into `OWNER` in `server/main.ts`.

That account is the admin, the only one there can be. Its panel at `/admin` has the missions to check, the players, letters from the form under every task, a journal, and a table of how many browsers got how far in each mission. That table is made of bare counters, nothing in it says who it was. It is opened from the window of the account, with the password once more. Until then the address answers like one that does not exist, to the admin as well, and the panel's code is not in the public build. See `server/admin.ts`.

An account is a name and a password, there is no e-mail; a recovery code is shown once at sign-up. Passwords are stored as scrypt hashes.

Signing in with GitHub is optional. Create an OAuth app with the callback `https://your-host/api/github/callback` and set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`; without them the button is not shown. The game asks for no scopes and does not keep the token.

`render.yaml` describes a free web service on Render. Free services fall asleep after 15 minutes. With `KEEP_AWAKE=1` the server calls itself every 10 minutes, and `.github/workflows/awake.yml` does the same from outside if the repository variable `SITE_URL` is set.

## Code

- `src/city` is the map, the signals, the traffic, the patrols and the devices. A signal cannot show green to both streets unless its guard has been switched off, and a bridge does not rise under a car.
- `src/cities` has the maps and what they look like from above.
- `src/missions` holds one file per mission: texts, hints, route, fix options and the vulnerable server.
- `src/net` has HTTP parsing, JWT, SHA-256, CRC-16, a template engine and small SQL and GraphQL engines.
- `src/shell` is the console, `src/ui` is everything on screen, `server` is accounts, progress, the rating and the table of the day.
- `src/cases` is the other side: the nights, the logs and the patches. `src/daily` makes the shift of the day and the mission of the week.
- `src/story` has the passengers, what they, the papers and the residents say, `src/radio.ts` decides who talks when, `src/ui/photo.ts` draws the pictures, `src/ui/face.ts` the portraits, `src/sandbox.ts` is the town without a goal.
- `src/press` is the newspapers: what every paper looks like and all the articles.
- `src/trace.ts` and `src/deeds.ts` record a run and repeat it. The server does that in a thread of its own (`server/referee.ts`).
- `tests` solve every mission through the console, every way of it, and then drive the car with a bot. They also check that no mission is won by doing nothing. `tests/solutions.ts` is one big spoiler.

To add a mission, write a file like `src/missions/zaton/d1-boards.ts`, list it in its city and put a solution into `tests/solutions.ts`.

The server tests also run against a real database if `TEST_DATABASE_URL` is set.

## Versions

The number in `package.json` is shown under the name of the game. A change players can see raises the middle number, a fix raises the last one, and `CHANGELOG.md` gets a section for it. When the tests on `main` are green, the workflow makes a tag and a release from that section.

## Limits

- `curl` and the shell know only the options listed in `/help`. No pipes.
- On a phone the map scrolls sideways and follows the car. It works, a big screen is nicer.
- Lamps in the rating come only from runs the server has repeated itself, and a run copied from another player is refused. It still cannot know whether somebody has read the hints or the solutions in this repository elsewhere.
- Without an account progress is kept in the browser's local storage. So is the mission in progress, with or without an account: a reload brings back the console, the variables and the access, and the car waits at its gate again.

Try these techniques only on systems you own or have permission to test.

## License

MIT. The clips in `public/voices` are synthetic speech generated with ESpeech and Qwen3-TTS, both under Apache 2.0, and with Supertonic 3, whose weights come under the OpenRAIL-M licence. Keep that note if you reuse them, and do not pass them off as recordings of a person. The fonts in `src/press/fonts` are cut out of Liberation Serif and stay under the SIL Open Font License, see `OFL.txt` there.

The cities, the people and the break-ins are invented. What that means is written down on the page [What the game is for](https://greenjack.onrender.com/#fiction).
