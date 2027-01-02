# Changes

Every release has a tag and a section here. The number stands under the name of the game and leads to its release.

## 2.24.1

- All the English voices are new now, and each character sounds more alike from mission to mission.

## 2.24.0

- Every mission is spoken now, the big jobs and the other side included: 99 missions in English and Russian.
- Most of the English voices are new, and some Russian lines have been recorded again with clearer pauses.

## 2.23.0

- Three big jobs at the end of Zarnitsa, Polyn and Gromada. Each one is a chain of holes with a plan, followed by a drive of its own kind: towing a safe that knocks over patrols on corners, driving up the ramp of a moving lorry, jumping over drawbridges while they open.
- A big job pays up to $16,000, more than any other mission.

## 2.22.0

- 79 pages about vulnerabilities, each in English and Russian: what it is, an attacker’s request, the mistake in code and the corrected code, and how to check your own site. They open without the game, from the menu and from the debrief after a mission.
- The operators notice an order that is sent to the same junction over and over. Two clicks are forgiven, after that each one costs more.
- When the gauge reaches the end, the red lamps go round and the screen goes dark. The warning is closed with a cross, and nothing you have found out is lost.
- “Start over” has moved to the task, and it asks before it forgets anything.

## 2.21.0

- Rook has a garage. Passengers pay for every mission in game dollars, and missions you have already finished have been paid too. Lamps stay where they are and are never spent.
- 53 things to spend it on: paint, stripes, something for the roof, wheels, light below the car, what it leaves behind, horns, and furniture for the garage. Everything can be tried on before it is paid for.
- The car on the map looks the way you have dressed it, and other players see your garage on your page. Nothing changes how it drives.
- Shifts of the day and missions of the week are paid as well. With an account the garage is the same on every device.

## 2.20.0

- A menu in the header: the shift of the day, the mission of the week, the sandbox, missions by players, the newspapers, the skill map and the rating. The same places stand above the towns in the list, where they used to hide below it.
- The leaf of the calendar and the star are gone from the header.
- A click on the number of the mission you are in no longer throws your progress in it away.

## 2.19.1

- `/help` in the console is a card with topics. Every command is explained in plain words, with an example that a click puts on the prompt.

## 2.19.0

- The other side has twenty cases instead of six, in four levels: easy, medium, hard and two with a star. New holes there: an unsigned pass, path traversal, a replayed order, mass assignment, file upload, a poisoned password letter, command injection, the key of a dismissed employee, stored XSS, web cache deception, a race between two servers, SSRF, request smuggling and prototype pollution.
- The attacker no longer comes back every night. A patch is tried by whoever fits the story: the thief, hired testers, a copycat, people after a reward, or a test bench. Each has a car of another colour.
- From the medium level on you choose the log yourself. In the hard cases nobody explains why a patch has failed, and with a star the report only counts the attacks that got through.
- The variants of a patch are shuffled, so the place in the list no longer gives the right one away.
- The new cases have no voices yet. They follow in the next version.

## 2.18.0

- Mission of the week: two holes one after the other and a patrol, new every Monday. There is a list of everybody who got through, and hints are there for those who want them.
- Five new awards: two for the shift of the day, three for the mission of the week.
- Towns are sorted into four levels, and the first one of every level is open from the start. Newcomers with experience can pick a town right away.
- Skill map: ten kinds of holes as streets, every mission a junction on them, and a key to what comes next. Guests have it as well.
- Every mission has a link of its own, for an article or a video. It opens the mission at once, even in a closed town, and shows a card in messengers.
- After a win the hole comes first. The newspaper opens once it is closed, and an issue about a hole that is still open has a key back to it.
- The page no longer reloads itself in the middle of a run when a new version has been put out meanwhile. On the other side that could cut off the night that tests your patch.
- Names in the tables of the day and of the week are readable in the dark theme. They were links in the blue of the browser.

## 2.17.1

- The shift of the day and the missions of players open again. They had been broken since 2.15.2.

## 2.17.0

- A reload no longer loses the mission. The console, variables, cookies, the access you have won, the request form, the lines found in a case and the tab you were on come back. The car waits at its gate again.
- Buses go all the way into their bay, stand straight in it and pull out smoothly.
- Cars, buses and lorries drive in and out over the edge of the map, not half of them at once.

## 2.16.3

- Every command in the text of a mission goes to the console on a click. `crc HEX`, `xor HEX HEX` and `jwt decode TOKEN` were copied before. What you have to fill in yourself is left off, and the caret waits in its place.

## 2.16.2

- In a mission that is behind you the passenger tells how it ended, and a key plays the recording of what they said before the trip. A run from memory ends with the last words as well.
- A click on the loudspeaker switches the sound off, another one brings back the level from before. Pointing at it still opens the fader.

## 2.16.1

- After a reload nobody talks without a voice any more. Browsers keep a page silent until the first click or key, so the text waits in full and the character starts with the sound at that first touch.

## 2.16.0

- The dark theme is dark all over: the task, the console form, the logs, the pages and the windows, and the town lies in the night with its lamps and windows lit.
- Tips after a failed run name only what the mission lets you use. In “The long way round” the camera is on no network, and now the tip says to drive round it.

## 2.15.2

- After a stop the key leads back to the start and no longer sends the car by itself: there is time to look round and set the lights.
- The portrait beside the result fills its block from top to bottom, and on a narrow board the keys stand under the words.
- Missions that leave the town, such as the container terminal, say so under their title, because the map is another one there.
- On a laptop or a bigger screen the page no longer scrolls: the board takes the height that is left, and a long message on the radio does not push anything down.
- Going to the console and back keeps the place where you stopped reading the task.
- The volume fader opens on pointing at the loudspeaker.

## 2.15.1

- Cars no longer stutter where a street meets a junction. Buses, trailers and trams follow the tracks of their own front round the corner.
- The volume is an upright fader without a number or a mute key: the lowest point is silence, and the loudspeaker is crossed out there.
- What the operators react to is a small hint over the gauge now, shown on pointing at it, as with the lamps.

## 2.15.0

- Getting away from the operators takes the console now. `/vpn` shows which network they are searching and which machines are free, and one outside that network has to be picked. A wrong one brings them eight seconds closer. Later towns tell networks apart by the third number, and the second search in a run covers two networks.
- Whoever is found sees it: the console turns red and fills with errors, the patrols leave for the address and the computer goes off. Then the level begins from its first second, with the requests already found still working.
- Russian voices are new, recorded with another model that reads stress from a dictionary.

## 2.14.0

- The operators defend themselves. You hear on their own line which junction they are about to look at, and a light costs double there. Past 50% they follow your line from relay to relay until you change it. Past 80% a red lamp turns, the horn sounds and they want new keys, which does not close the hole.
- Each of these is explained once, with the clock stopped. The first town knows only the looking.
- People in the street talk about what happens in front of them: chases, accidents, lights that turn by themselves, breakdowns, late buses. More than 1100 new lines, some of them conversations, and they do not repeat themselves.

## 2.13.0

- Three ambushes: a cash van in Zlatov, a motorcade in Zaton that ends at a pier with a motorboat, and a prison bus in Kremen. Somebody else drives through the town first, and the player spoils their way until they come past the crew.
- From the third town on, main streets have two to four lanes each way. Small ones keep one.
- Taxis, buses with stops in bays, ambulances. Cars break down and sometimes collide in every town with wide streets.
- In about half of the attempts without a chase a police car drives round the town. A light that changes near it is noticed sooner.
- The passengers of the three new missions have no voices yet, their lines are typed out.
- What happened to the car is told by the people in it, with a portrait in place of a coloured sign.

## 2.12.0

- Gromada has avenues with two lanes each way. Cars break down on them and stand with hazard lights on, others squeeze past, and now and then two of them collide.
- Without lights the cars give way to the right, and after a while somebody waves the others through.
- The newspapers look and read like newspapers: every town has a paper of its own, and all 79 articles are new.
- A volume slider, a page that says what is invented and what the game is for, and the version under the name.
- The game loads less at the start and draws less on phones and slow computers.

## 2.11.0

- Gromada, a city with roundabouts and one-way streets, lorries and motorcycles.
- Passengers speak and move their lips.

## 2.10.0

- A new story around a getaway driver, with a portrait for every passenger.
- Staged accidents and a taxi double. Cameras are easier to see.

## 2.9.0

- Radio, newspapers and a town that remembers.
- A sandbox, detours round cameras, and a first minute without reading.

## 2.8.1

- A road sign typeface, calmer colours, new mission texts.

## 2.8.0

- Yasen, an old town with posts, a tram and cameras you can watch.

## 2.7.0

- Letters, votes for player missions, link cards and step counters.

## 2.6.0

- Polyn, a city of tolls, uploads and trusting sites.

## 2.5.0

- A panel for the admin, and a choice whether the name is shown.

## 2.4.0

- Zarnitsa, a rating that the server checks, player pages with awards, a mission editor and sound.

## 2.3.0

- A rating by lamps and a light theme.

## 2.2.0

- The other side: night shifts that read logs. A shift of the day.

## 2.1.0

- Sign in with GitHub, slash commands in the console, hints that follow the player.

## 2.0.0

- More cities, with patrol cars, drawbridges, road boards, a substation and rubbish trucks.
- Accounts and a server.

## 1.0.0

- Veresk, one city with ten missions.
