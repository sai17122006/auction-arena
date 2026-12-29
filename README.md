# Auction Arena

A fan-made, multiplayer IPL auction simulator. Managers create public or private rooms, choose franchises, bid on players, select a Playing XI and compare final standings.

## Run locally

The Windows x64 ZIP includes a portable Node.js runtime. Extract the **entire ZIP**, then double-click `start.cmd`. The browser opens automatically at http://localhost:3000. Keep the command window open while playing.

On other platforms, install Node.js 18 or newer. From this folder run

```sh
node server.js
```

Open http://localhost:3000 in your browser. No package installation is required.

The bundled runtime is Node.js v24.24.0 from https://nodejs.org/dist/v24.24.0/. Its license and the verified archive SHA-256 are in `runtime/`.

To change the port, set the `PORT` environment variable before starting the server. On PowerShell, use `$env:PORT=4173; node server.js`.

## Play with friends

1. Start the website and create a room.
2. In the room lobby, select **Invite friends**.
3. For friends on the same Wi-Fi or LAN, select a reachable network address and copy the invite link. Each friend opens it, enters a manager name and joins.
4. Everyone picks a franchise. The host starts the auction once everyone has joined.

The server listens on all network interfaces. Your firewall must allow the chosen port on your private network. If the address list contains several network adapters, try the address belonging to your Wi-Fi or Ethernet connection. A `localhost` link only works on the computer running the server.

Separate browser tabs can join as different managers. Each tab keeps its own session and reconnects to its team after a connection drop. Keep session tokens private. Completed rooms are cleared from the browser session when you leave the results.

### Play over the internet

Deploy this folder to a Node.js hosting service or a container host with a public HTTPS address. Run **one server instance** with a persistent writable disk. Set `ARENA_DATA_FILE` to a file on that disk. If the host supplies a port, set `PORT` to that value. Set `PUBLIC_URL` to the public HTTPS origin, such as `https://your-arena.example`, if you also access the server locally. Ensure the proxy streams `/api/events` without buffering.

**Render free hosting:** the default filesystem is ephemeral. Rooms can disappear when the instance sleeps, restarts or redeploys. Finish an auction in one sitting and avoid deployments during a game. For durable rooms, use a persistent disk on a supported plan and point `ARENA_DATA_FILE` at it. Setting the variable alone does not make storage persistent.

A Dockerfile is included. For a local container test, run

```sh
docker build -t auction-arena .
docker run --rm -p 3000:3000 -v arena-data:/data auction-arena
```

For internet hosting, use your provider's HTTPS and persistent-volume configuration. Share the hosted address or its invite links with friends. Public rooms appear in the room browser. Private rooms are accessible by code. Hosting is not included in this ZIP.

## Auction rules

- Mini auctions give each franchise ₹120 Cr. Managers may retain up to six players whose team field matches their franchise, with at most five capped and two uncapped. Capped players cost ₹18, ₹14, ₹11, ₹18 and ₹14 Cr in selection order. Uncapped players cost ₹4 Cr each. Every human must confirm a selection or no retention before the host starts. Bots retain their highest-rated eligible players.
- The host chooses a squad limit of 15, 20 or 25. With bots disabled, only human-selected franchises participate. With bots enabled, the remaining franchises are filled by bots at the start.
- Each lot opens at its base price with a 10-second timer. Each bid resets the timer. Below ₹1 Cr, bids rise by ₹0.05. From ₹1 to below ₹2, the step is ₹0.10. From ₹2 to below ₹10, it is ₹0.20. From ₹10 to below ₹20, it is ₹0.25. From ₹20 onward, it is ₹0.50. Steps stop at the next boundary. The server checks purse, squad capacity and overseas limits.
- Marquee 1 and 2 run first, followed by capped Batters, Bowlers, Wicketkeepers and All-rounders, then the same uncapped roles. Sets contain up to eight players. Capped sets alternate shuffled high-, medium- and low-rated groups. Each room keeps its order once the auction starts. The three-dot button beside Bid opens the sets.
- The host can pause or resume bidding, close lots and end the auction. Bot settings are chosen in the lobby. The activity log records bids, sales and host actions.
- Rooms can enable Right to Match and an unsold second round. The host chooses one or two RTM cards per franchise. The old team has 10 seconds to request RTM. The buyer has 30 seconds to keep or raise its offer, and the old team has 30 seconds to accept or decline. Only acceptance consumes a card.
- The unsold round repeats unsold lots in random order. Overseas limits allow six players in a 15-player squad, eight in a 20- or 25-player squad, and four in the Playing XI.
- Room chat is available in the live auction's right panel. Messages and one-tap reactions are shared with room members.
- The host can close a lot or end the auction early. Unsold players are skipped. At the end, managers select up to 11 players from their squads. The host can publish standings with automatic selections for managers who have not submitted.
- Standings combine player quality, based on base price and available batting or bowling statistics, with role-balance bonuses. The maximum score is 100. Equal scores share a rank.

## Data and attribution

The IPL 2027 simulation uses the post-auction 2026 squad snapshot. See [squads and removals](IPL_2026_SQUADS_AND_REMOVALS.md), [rating method and missing data](PLAYER_RATING_NOTES.md), and [top 50 ratings](TOP_50_PLAYER_RATINGS.md). Retention and RTM use the 2026 team field. Unassigned players have no team. Player prices and ratings are simulation estimates.

Portraits are sourced from IPL, ICC, CricketAddictor and Wikimedia Commons. Players without available portraits use a placeholder. See [photo credits](PLAYER_PHOTO_CREDITS.md). Official franchise icons are sourced from the [IPL teams page](https://www.iplt20.com/teams) and stored locally in `public/logos`.

This is an independent fan project. It is not affiliated with the BCCI, IPL or any franchise. Names, photographs and trademarks belong to their respective owners. Confirm usage rights before public or commercial distribution.

## Development

Run `node --test test.js` to check the multiplayer lifecycle, host permissions, purse checks, mini retention, bots, RTM, the unsold round and overseas limits. On Windows you can use ` .\runtime\node.exe --test .\test.js` from this folder.

The auction clock synchronizes with server time. The live screen updates changed elements in place. On phones, the bid controls stay visible and squad, teams and chat use tabs. Player portraits are compressed WebP files. Wishlists stay in the browser. Effects and voice announcements have separate controls in the auction menu. Voice and vibration availability depend on the browser and device.

The server saves rooms to `rooms.json` beside `server.js`. Set `ARENA_DATA_FILE` to use another writable path. Room session tokens are stored in browser storage for resuming. This is a single-instance prototype with no account system. A public production deployment should add rate limiting, expiry, monitoring and a managed database.
