# Nine Courts

Nine tic-tac-toe courts and one pile of cards. Draw a card: if it is a number from 1 to 9, put your mark in that court. A picture card or 0 is a skip, and a +2 card lets you draw two more cards. Three in a row wins a court, and the player with the most courts wins.

## Play

- **One device:** two players take turns.
- **Two devices:** one player taps *Create a game* and sends the link or code. No accounts needed.
- **Computer:** easy, medium or hard.

Players choose their names and pen colours, and a toss decides who goes first. A full court with no three in a row counts for nobody. The pile has 90 cards: 72 numbers, 9 skips and 9 +2 cards. During a +2, a skip uses up only that one draw, and another +2 adds two more. A finished court takes its number cards, one skip and one +2 out of the pile. The game ends early once a player is too far ahead to be caught.

On two devices, the player who creates the game must keep the page open. If either phone sleeps or reloads, the game carries on when it returns.

Moves travel through free public MQTT relays, so players can be on different networks. Messages are scrambled with a key made from the game code, and hold only the game and the names players type in. The relays are shared test services without any promise of uptime, so the game uses several at once.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page and styles |
| `game.js` | Rules, computer player, drawing and touch |
| `online.js` | Linking two devices |

There is no build step. To run it locally, serve the folder, for example with `python3 -m http.server`.

## Credits

Device linking uses [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT), with public relays by Eclipse, shiftr.io, Mosquitto, EMQX and HiveMQ.
