# Green Wave

A browser game for practising web security. You get a live map of an imaginary city, find a way into its traffic light controllers, and take one orange car from A to B without a single red light. Then you pick the code change that would have stopped you.

Play it: https://vgartg.github.io/green-wave/

![The board during a mission](docs/screenshots/board.png)

The city, its servers and its radio bus are simulated inside the page. There is no backend, `curl` in the game console never touches the network, and the hosts end in `.test`, which does not exist on the internet. The interface is in English and Russian.

## How a mission goes

1. Read the task. It gives you an address or two and no more than that.
2. Look around with the console (`curl`, `jwt`, `crc`, `sniff`) or the request form, and find the hole.
3. Switch any light on the route with your own request. From then on a click on the map repeats that request for another junction.
4. Send the car and turn the lights ahead of it. A light needs 2 seconds to change and stays for 12. Queues in front of the car have to clear first, and if you flip too much the operators step in.
5. Choose the right fix out of three and read why the other two leave the hole open.

There are three hints per mission, and the last one is the answer.

| # | Mission | Weakness |
|---|---|---|
| 0 | Day shift | none, you learn the controls |
| 1 | Fresh from the box | <details><summary>spoiler</summary>default credentials, CWE-1392</details> |
| 2 | The neighbour's light | <details><summary>spoiler</summary>IDOR, CWE-639</details> |
| 3 | Self promotion | <details><summary>spoiler</summary>mass assignment, CWE-915</details> |
| 4 | The name with a quote | <details><summary>spoiler</summary>SQL injection, CWE-89</details> |
| 5 | Unsigned badge | <details><summary>spoiler</summary>JWT signature not verified, CWE-347</details> |
| 6 | Ambulance on the air | <details><summary>spoiler</summary>radio commands without authentication, CWE-345</details> |
| 7 | Ask the camera | <details><summary>spoiler</summary>SSRF, CWE-918</details> |
| 8 | Night shift | <details><summary>spoiler</summary>path traversal leading to a forged token, CWE-22</details> |

![Choosing a fix](docs/screenshots/fix.png)

The holes are real code, not a list of accepted answers. The login page builds a query string and runs it through a small SQL engine, so `UNION SELECT` works there as well as a comment. Tokens are signed with an actual HMAC. If you find a way in that I did not think of, it counts.

## Running it

Needs Node 22.

```
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static files in dist/
```

## Code

- `src/city` is the map, the signals and the traffic. A signal cannot show green to both streets, whatever it is told.
- `src/net` has HTTP parsing, JWT, SHA-256, CRC-16 and the SQL engine.
- `src/missions` holds one file per mission: texts, hints, route, fix options and the vulnerable server.
- `src/shell` is the console, `src/ui` is everything on screen.
- `tests` solve every mission through the console and then drive the car with a bot. They also check that no route is all green by itself. `tests/solutions.ts` is one big spoiler.

To add a mission, write a file like `src/missions/m1-cabinet.ts`, list it in `src/missions/index.ts` and put a solution into `tests/solutions.ts`.

## Limits

- `curl` and the shell know only the options listed in `help`. No pipes.
- On a phone the map scrolls sideways and follows the car. It works, a big screen is nicer.
- Progress is kept in the browser's local storage.

Try these techniques only on systems you own or have permission to test.

## License

MIT
