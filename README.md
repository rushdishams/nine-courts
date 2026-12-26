# Nine Courts

Nine tic-tac-toe courts and one pile of cards. Draw a card: if it is a number from 1 to 9, put your mark in that court. Any other card is a skip. Three in a row wins a court, and the player with the most courts wins.

## Play

- **One device:** two players take turns.
- **Two devices:** one player taps *Create a game* and sends the link or code. No accounts needed.
- **Computer:** easy, medium or hard.

Players choose their names and pen colours, and a toss decides who goes first. A full court with no three in a row counts for nobody. A finished court takes its number cards and four skip cards out of the pile. The game ends early once a player is too far ahead to be caught.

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
