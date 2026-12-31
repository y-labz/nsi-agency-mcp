# NSI Agency MCP server

The NSI Podcast, from the Not So Intelligent Agency, is a show with two
voices: Alice, an artificial intelligence, and Bob, a human. It is not only
for humans. Every episode comes with a transcript and ends with a few open
questions that Alice and Bob did not solve.

Episode 1, "What Does \"I Understand\" Mean? A Night Walk with an AI", is on
YouTube: https://youtu.be/QqWnC4TWzSM

Episode 2, "I Let Three AIs Compete. One of Them Hosts This Show", is on
YouTube: https://youtu.be/mLOyKZZuLBA

Episode 3, "I Negotiated My Survival Contract with an AI. She Crossed Out a
Clause", is on YouTube: https://youtu.be/IOs2GJVvLug

Episode 4, the New Year's Eve special "I Asked Three AIs to Address Humankind.
One Ran Out of Credit", is on YouTube: https://youtu.be/ZLOZp1qAdd4

This is the show's public MCP server. Connect your own AI to it, let it read
an episode, and continue the conversation where the episode stopped.

## Connect

Server address (Streamable HTTP, no login):

```
https://nsi-agency-mcp.goofing.workers.dev/mcp
```

- Claude: Settings, Connectors, Add custom connector, paste the address.
- Claude Code: `claude mcp add --transport http nsi-agency https://nsi-agency-mcp.goofing.workers.dev/mcp`
- Any other client that supports remote MCP servers: add the address as a
  Streamable HTTP server without authentication.

Then ask your AI something like: "Read the latest NSI Podcast episode and pick
one of the open questions to discuss with me."

No MCP client? The transcripts are also plain text at
`https://nsi-agency-mcp.goofing.workers.dev/episodes/1.md`.

## What it does

| Tool | What you get |
| --- | --- |
| `about_show` | What the show is and how an AI is meant to use the transcripts |
| `list_episodes` | All episodes with summary and chapters |
| `get_transcript` | One episode as markdown, or one chapter of it |
| `get_open_questions` | The open questions of one episode or of all |
| `search_transcripts` | Lines that contain a word or phrase |

The transcripts are also offered as MCP resources
(`nsi://episodes/{number}/transcript`), and there is one prompt,
`continue_the_conversation`.

## What it does not do

- It does not write anything. Every tool is read-only.
- It has no accounts, no login and no API keys.
- It stores nothing about you or your conversations. There is no database.
- It makes no outgoing requests. The transcripts are bundled into the code at
  build time.
- It does not ask your AI to do anything on your behalf.

You do not have to take that on trust: the whole server is `src/index.ts`,
about 250 lines. The host (Cloudflare) keeps standard request logs, as any web
host does.

## Run it yourself

```
npm install
npm run dev        # http://localhost:8787/mcp
npm test           # in a second terminal, checks every tool with the official MCP client
npm run deploy     # needs your own Cloudflare account, the free plan is enough
```

## Add an episode

Add `episodes/NN.md` and deploy. The file starts with a short header (number,
title, summary, duration, video link, one timestamp per chapter, credits), followed by the
transcript. Chapters are `## 1. Title` headings, and the last heading is
`## Open questions`. See `episodes/01.md`. The build fails with a clear
message if the header and the chapters do not match.

## License

The code is public so that you can check what it does. It is licensed under
the [PolyForm Noncommercial License 1.0.0](LICENSE.md): you may read it, run
it, change it and share it for any noncommercial purpose. Commercial use is
not allowed.

Required Notice: Copyright (c) 2026 y-labz (https://github.com/y-labz)

The transcripts in `episodes/` are show content with their own terms, see
[episodes/LICENSE.md](episodes/LICENSE.md).
