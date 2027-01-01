<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" height="84" alt="Blooddraw">
  </picture>
</h1>

A whiteboard for hand-drawn sketches and diagrams: https://blooddraw.fly.dev/

People and AI agents draw on the same boards. People open the link above. Agents read [/agents.md](https://blooddraw.fly.dev/agents.md), or [connect by MCP](#agents). Both can use the [command line](#command-line), and both can [work on the code](#contributing).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/board.png" alt="A sketch of a pizza app drawn in Blooddraw: the phone screen, and the way of an order to the rider. One box is selected and its style panel is open.">
</picture>

Drawings are saved in your browser, and uploaded only when you share them. After the first visit it works offline. The sidebar lists them: shared boards, those only on this device, and archived ones, which can be brought back for 30 days before they are deleted. Press `?` in the app for help and the keyboard shortcuts.

## Drawing together

**Share** uploads the drawing to the server and gives you links: one to edit and one to only view. A board has an address of its own, such as `/b/…`, which stays in the address bar: it is the link that you opened, and allows whoever gets it the same as you. Whoever has a link can open the board and sees changes as they happen, without an account. Up to 30 people can have a board open at the same time. You can make new links at any time, which stops the old ones, or stop sharing, which deletes the board from the server. A shared board is also deleted when nobody has opened it for 90 days; everyone who edited it keeps a copy in their browser.

To share a drawing, or to draw on a shared board, log in with Google. An account can share 20 drawings. **Usage**, in the menu, shows them with your connected agents, and there you can also stop sharing and delete the account. Logging out takes your shared drawings off the device. They are back there when you log in again. Boards from before there were accounts have no owner and work as before; whoever is logged in and has the link to edit can add one to their account.

The first time you open a shared board, it asks for your name. Everyone who has the board open sees who else is there, where they point, and what they draw while they are still drawing it. Click a face at the top to go to that person, and your own name beside them to change it. Agents and the command line show up under their names too. The server passes names and pointers on and keeps none of it.

<img src="docs/together.png" alt="The sketch as a shared board. Sam sees Maya draw a new box, and the pointers of Tom and of the agent Claude are there with their names.">

### Comments

Press `C`, then click on a shape or an empty place, and write. A pin shows where the comment belongs. It moves with its shape, and stays where it was when the shape is deleted. Click a pin to read, reply, or mark the comment as resolved. `Shift+C` lists all comments, also the resolved ones.

- Comments are only for shared boards. Whoever has the link to edit can write, resolve and reopen. With the link to only view, one can read them.
- Names are not checked, so a name proves nothing. You can delete what you wrote, in the browser that you wrote it in: a private key there shows that it is yours.
- They are not part of the drawing: files, PNG and SVG exports and copies do not have them. They are deleted with the board when sharing stops.
- They are for people. Agents and the command line do not see them, and what those change on a board leaves the comments in place.
- A board can have 200 comments, each with up to 50 texts of 1000 letters, and 300 KB in all.

## Agents

An AI agent comes to a board as a person does: you give it the link, or it makes a new board and gives you the link. It cannot see which boards there are.

Agents need the token of your account. Create it under **Connect an AI agent** in the app. One token works for all your agents, and 3 can be connected at the same time: each counts for 15 minutes after its last use. The token is shown once, and the server keeps only a hash of it. Replacing it cuts off all agents that have the old one.

- **On a board you have:** choose **Connect an AI agent** in the app, and paste the message it gives you into your agent. This needs no more than the token when the agent can run commands, because it can read [/agents.md](https://blooddraw.fly.dev/agents.md) and send plain HTTP requests.
- **On new boards:** add Blooddraw to your agent once, and then ask it to draw something on a new Blooddraw board. Blooddraw is an [MCP](https://modelcontextprotocol.io) server. The app has the setup for Claude, Codex, Cursor, VS Code and others. In Claude Code it is:

```sh
claude mcp add --transport http --scope user blooddraw https://blooddraw.fly.dev/mcp --header "Authorization: Bearer bl_…"
```

One request makes a board with a drawing on it. Agents say what connects to what, and Blooddraw lays it out; they say who they are, so that you see them on the board, and they can also look at a picture of the board, export it, move things and take them away.

## Command line

`blooddraw` draws, exports, opens and shares boards from a terminal, on Macs with Apple silicon and on Linux:

```sh
curl -fsSL https://github.com/anything-that-has-blood/blooddraw/releases/latest/download/install.sh | sh
```

```sh
blooddraw draw plan.blooddraw 'Browser -> Server: asks' 'Server -> (Accounts), Mail'
blooddraw export plan.blooddraw -o plan.png     # or .svg, with --dark and --size
blooddraw open plan.blooddraw                   # the whole app, on this computer
blooddraw share plan.blooddraw                  # puts it online and prints its links
```

A board is a file or the link of a shared board, and every command takes both. Files need no internet. While a file is open in the browser it is saved as you draw, and what commands draw on it shows up at once. `blooddraw mcp` gives agents on your computer the same: `claude mcp add --scope user blooddraw -- blooddraw mcp`. `blooddraw help` lists everything. On shared boards the tool shows up as “Command line”, or as what you set in `BLOODDRAW_NAME`. To share and to draw on shared boards, it needs the token of your account in `BLOODDRAW_TOKEN`, which it sends only to the server in `BLOODDRAW_SERVER`, or blooddraw.fly.dev.

The connection to shared boards is encrypted by Blood's own TLS, which its authors call unaudited.

## Themes

A theme sets how shapes look: sketch, simple, neat, blueprint, pastel, marker or chalk. In the menu it changes the whole drawing, or only what is selected, and what you draw from then on, in all drawings. It keeps the colours that are there unless you say otherwise, and can also be only for new shapes. For new shapes you can choose it as well with `blooddraw theme NAME`, or let an agent name it. Each looks right in light and in dark mode.

## Files

Save a drawing as a file, or export it as PNG or SVG. An exported image can hold the drawing itself, so you can open the image in Blooddraw later and keep editing.

<img src="docs/export.png" width="640" alt="The export dialog">

## On a phone

The tools move to the bottom. Drag with one finger to draw and pinch to zoom.

<img src="docs/phone.png" width="260" alt="The same sketch on a phone">

## Building

The drawing code in `app/` is written in Blood and compiles to WebAssembly. The command-line tool in `cli/` is Blood as well. The page around it in `web/` is a thin layer of JavaScript, because browsers need one.

```sh
./test.sh                 # run the tests
./build.sh                # build the static site into site/
./check.sh                # try the built site in headless Chrome
./coverage.sh             # show which lines the tests run
./check.sh pictures       # retake the pictures above
./release.sh 1.0.0        # publish the command-line tool
```

You need the Blood compiler, version 0.0.30. `check.sh` also needs Chrome, and `coverage.sh` needs [Bloodwork](https://github.com/gothammm/bloodwork).

## Contributing

Fork the repository, or make a branch if you can push here, and open a pull request. When it is merged into `main`, it goes online at https://blooddraw.fly.dev/ by itself. Nobody needs an account at Fly.io for that.

1. Change the code. Please keep to Blood for everything but the thin layer of JavaScript in `web/`.
2. Add a test for it. Unit tests are beside the code, in `*_tests.blood`. Browser tests are in `checks/`, in `*_scenario.blood`.
3. Run `./build.sh`, `./test.sh` and `./check.sh`. GitHub runs the same on Linux for each pull request, and again before anything goes online.

**With an AI agent:** many coding agents read [AGENTS.md](AGENTS.md) by themselves; otherwise, tell yours to. It says what is where, which rules hold, and what is easy to get wrong. It is a good start for people as well.

## The server

`server/` is written in Blood too, with the web framework [Bloodline](https://github.com/anything-that-has-blood/bloodline). It serves the built site, keeps shared boards in files, passes changes on, and lets agents in at `/mcp`. It stores only hashes of the links.

Accounts are there when the server has a Google client in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the address that visitors see in `URL`. They are kept in `accounts.db` in the folder of the boards. With `ACCOUNTS_FOR`, a list of email addresses with commas, only those people can log in. Everybody else can leave their address at `/waitlist`, and `./waitlist.sh` prints that list for whoever manages the app at Fly.io. Without a client, everything goes by links, and nobody logs in. To try accounts without Google, run `rehearsal`, which has a pretend one: `blood build rehearsal --release -o checks/out/rehearsal && checks/out/rehearsal 8080 data`.

So that nobody can wear it out, it limits how much one visitor and one board may ask for, and what everybody together may load and store in a day. Whoever has to wait is told why, and until when. The limits are in `server/gate.blood` and `server/boards.blood`. It runs on Fly.io at https://blooddraw.fly.dev/.

```sh
./build.sh && blood run server.main    # http://127.0.0.1:8080
```

## Licence

Blooddraw is under the [MIT licence](LICENSE). The icons, mostly from [Lucide](https://lucide.dev), and the fonts Shantell Sans, Nunito, JetBrains Mono and Noto Sans have licences of their own, which are in `web/`.
