# Greenjack

A browser game for practising web security. You get a live map of an imaginary city, break into its traffic lights, bridges, road boards and police radio, and use them to get one orange car from A to B. Then you pick the code change that would have stopped you.

Play it: https://greenjack.onrender.com (with accounts) or https://vgartg.github.io/greenjack/ (without).

![A chase in Zaton](docs/screenshots/board.png)

The cities, their servers and the radio bus are simulated inside the page. `curl` in the game console never touches the network, and the hosts end in `.test`, which does not exist on the internet. The interface is in English and Russian, dark by default, with a light theme a click away.

## How a mission goes

1. Read the task. It gives you an address or two and no more than that.
2. Look around with the console (`curl`, `fuzz`, `jwt`, `crc`, `sniff`) or the request form, and find the hole.
3. Make one thing obey with your own request. From then on a click on the map repeats that request for another junction, bridge or street.
4. Send the car. In most missions it must not stop, in a chase it may stop but must not be caught.
5. Choose the right fix out of three and read why the other two leave the hole open.

A mission has three lamps: the car has arrived, the hole is closed, no hints were used. The fix lamp is only given for a right answer at the first try. A lost lamp can be earned back by playing the mission again from memory. Lamps give ranks, and enough finished missions open the next city. "Top" in the header shows the five players with the most lamps, and a page with the first twenty; everybody below sees only their own count. Names appear there, as in the table of the day, only if their owner has ticked the box in the account.

Hints follow what you have already done in the console or the request form, so the next one is about the step you are stuck on.

| City | Missions | What is new |
|---|---|---|
| Veresk | 9 | the basics: default passwords, IDOR, SQL injection, JWT, SSRF |
| Solonets | 9 | backups, headers, cookies, brute force, NoSQL, shell, XSS, prototype pollution |
| Kremen | 7 | chains: one hole is not enough |
| Zlatov | 4 | robberies, with patrol cars that hunt you |
| Zaton | 10 | road boards, police radio, drawbridges, a substation, rubbish trucks and a garage to hide in |
| The other side | 6 | you are the one who was hacked: logs, a patch, and the same night again |

Zaton shows its devices one at a time, then two together, and ends with missions that can be won in several ways. Hints there belong to a way: you pick a direction and open hints for that one only, and the others stay a secret.

![Hints for three ways](docs/screenshots/ways.png)

## The other side

Here the car has already got through at night, and you have the logs: web server, sign-ins, signals, cameras. Filter them, answer three questions by pointing at the line that proves it, then choose the patch and let the night repeat. The same requests run against your patched code. If the patch is too weak the car gets through again, and if it is too strict the people on duty are locked out, which is just as bad. Only the first patched night counts for the lamp.

![Reading the logs](docs/screenshots/logs.png)

## Shift of the day

Every day at midnight UTC there is a new route and a new hole, the same for everybody, made from the date. The clock starts when you open the shift and stops when the car arrives, and every hint costs five minutes. Signed-in players get into the table of the day, and a name is shown there only if its owner allows it in the account. The last seven days can still be played without the clock.

The server keeps the time itself and replays your requests against its own copy of the mission, so a result without the hack is refused. The number of hints is what the page reports, so that part is a matter of honour.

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

It creates its tables on the first start. An account is a name and a password, there is no e-mail; a recovery code is shown once at sign-up. Passwords are stored as scrypt hashes.

Signing in with GitHub is optional. Create an OAuth app with the callback `https://your-host/api/github/callback` and set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`; without them the button is not shown. The game asks for no scopes and does not keep the token.

`render.yaml` describes a free web service on Render. Free services fall asleep after 15 minutes. With `KEEP_AWAKE=1` the server calls itself every 10 minutes, and `.github/workflows/awake.yml` does the same from outside if the repository variable `SITE_URL` is set.

## Code

- `src/city` is the map, the signals, the traffic, the patrols and the devices. A signal cannot show green to both streets, whatever it is told, and a bridge does not rise under a car.
- `src/cities` has the maps and what they look like from above.
- `src/missions` holds one file per mission: texts, hints, route, fix options and the vulnerable server.
- `src/net` has HTTP parsing, JWT, SHA-256, CRC-16, a template engine and small SQL and GraphQL engines.
- `src/shell` is the console, `src/ui` is everything on screen, `server` is accounts, progress, the rating and the table of the day.
- `src/cases` is the other side: the nights, the logs and the patches. `src/daily` makes the shift of the day.
- `tests` solve every mission through the console, every way of it, and then drive the car with a bot. They also check that no mission is won by doing nothing. `tests/solutions.ts` is one big spoiler.

To add a mission, write a file like `src/missions/zaton/d1-boards.ts`, list it in its city and put a solution into `tests/solutions.ts`.

The server tests also run against a real database if `TEST_DATABASE_URL` is set.

## Limits

- `curl` and the shell know only the options listed in `/help`. No pipes.
- On a phone the map scrolls sideways and follows the car. It works, a big screen is nicer.
- Lamps are counted in the browser and the server takes its word for it, so the rating can be cheated. The table of the day cannot be as easily.
- Without an account progress is kept in the browser's local storage.

Try these techniques only on systems you own or have permission to test.

## License

MIT
