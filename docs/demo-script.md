# Showing Dispatch in five minutes

## Before

1. Start it: `scripts/demo.sh`. Give it a key with `GEMINI_API_KEY=...`, or `KEY_FILE=path/to/.env`.
2. Check it, a few minutes ahead: `node scripts/check-demo.js`. It walks every step below with the real model and says "Ready to show." The free key allows 15 requests a minute, so leave a minute between the check and the demo.
3. Open <http://localhost:5173> in a clean window, at normal zoom.

No internet, or the model is down? `/today`, `/archive`, and `/demo` still work from the bundled editions. So does the [public site](https://dispatch-six-rho.vercel.app).

## The walk

| Time | Show | Say |
|---|---|---|
| 0:00 | `/today` | "This is today's paper. A language model read about a hundred stories from five sources this morning opened the articles, and kept a handful." Switch the role in **Written for** and point out that the picks change. |
| 1:00 | `/try`: pick a role, a level, beats | "It writes one for you, live." The draft streams in; then every line is checked against the articles. The whole thing takes 30 to 60 seconds, so talk over it. |
| 2:00 | **Get this every morning**, any address ending in `@dispatch.test` | "No passwords. The link would arrive by email; here it's on the page." Open it. |
| 2:30 | **Read today's edition now** | "This one is mine: stored, searchable, and tomorrow's will know what I read today." Save a story. Press **Listen**. |
| 3:30 | `/api/outbox` | "This is what lands in the inbox at 8 a.m." |
| 4:00 | Sign in as `editor@dispatch.test`, open `/admin`, **Brief scores** | "I don't take the model's word for it. Every claim is checked against the article, quotes must match the original thread, and a second pass scores each brief." |
| 4:30 | `/stack`, **Try an example** | "This one has no model in it. You list what you run, and it tells you what needs an upgrade, by when, and what goes first. Laravel 12 doesn't support PHP 8.6 yet, so it says 8.5." |
| 5:00 | The style-example story below | |

## The story worth telling

"The first real edition had two lines copied word for word from the examples in my own prompt, presented as news. The model that scores briefs gave it 5, 5, and 4 out of 5. So now code compares every line with the prompt, sends copies back, and drops them if they come back again. I also rewrote the examples around things that will never be in the news."

## If they ask

- **Is it live?** The public site is. Accounts and email run here, on this machine; they are built and tested, and not deployed.
- **How many users?** None yet.
- **Which model?** Whatever key it is given. This demo uses `gemini-3.5-flash-lite` on the free tier.
- **What does it cost?** Nothing on the free tier. No paid cost has been measured.
- **Can it be wrong?** Links, titles, and quoted comments come from the source. Each claim is checked against the article by a second pass, which catches mistakes, but not all of them. Summaries and opinions are the model's, so yes.
