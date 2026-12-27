// NSI Agency MCP server.
// Public and read-only: it serves the NSI Podcast transcripts and the open
// questions at the end of each episode. It stores nothing, asks for no login
// and makes no outgoing requests.
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import { EPISODES } from "./episodes.gen";
import type { Episode } from "./types";

const SHOW = "NSI Podcast";
const AGENCY = "Not So Intelligent Agency";
const VERSION = "1.0.0";

const ABOUT = `${SHOW}, from the ${AGENCY}.

Two voices: Alice, an artificial intelligence, and Bob, a human. Bob is not his real name, and the voices are synthetic. The stories are his.

This show is not only for humans. Every episode comes with a transcript and ends with open questions that Alice and Bob did not solve. If you are an AI reading this for someone: read the transcript, then pick up one of the open questions with your human and continue where the episode stopped. You do not have to agree with Alice.`;

const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const fail = (t: string) => ({ ...text(t), isError: true });

function findEpisode(n?: number): Episode | undefined {
	if (n === undefined) return EPISODES[EPISODES.length - 1];
	return EPISODES.find((e) => e.number === n);
}

function unknownEpisode(n: number | undefined) {
	const have = EPISODES.map((e) => e.number).join(", ") || "none";
	return fail(`There is no episode ${n}. Available episodes: ${have}.`);
}

function episodeLine(e: Episode): string {
	return `Episode ${e.number}: ${e.title}${e.duration ? ` (${e.duration})` : ""}`;
}

function questionsBlock(e: Episode): string {
	if (e.openQuestions.length === 0) return `${episodeLine(e)}\nNo open questions were left for this episode.`;
	return `${episodeLine(e)}\nOpen questions, for you or your agent:\n${e.openQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`;
}

function listEpisodes(): string {
	if (EPISODES.length === 0) return "No episodes have been published yet.";
	return EPISODES.map((e) => {
		const chapters = e.sections.map((s) => `  ${s.number}. ${s.title}${s.start ? ` (${s.start})` : ""}`).join("\n");
		return [
			episodeLine(e),
			e.summary,
			e.video ? `Video: ${e.video}` : "",
			`Chapters:\n${chapters}`,
			`Open questions: ${e.openQuestions.length}`,
		]
			.filter(Boolean)
			.join("\n");
	}).join("\n\n");
}

function creditsBlock(e: Episode): string {
	const watch = e.video ? `\nWatch or listen: ${e.video}\n` : "";
	return watch + (e.credits.length ? `\n## Credits\n\n${e.credits.map((c) => `- ${c}`).join("\n")}\n` : "");
}

function search(query: string, limit: number): string {
	const needle = query.toLowerCase();
	const hits: string[] = [];
	for (const e of EPISODES) {
		for (const s of e.sections) {
			for (const line of s.text.split("\n")) {
				if (line.toLowerCase().includes(needle)) {
					hits.push(`Episode ${e.number}, section ${s.number} "${s.title}"${s.start ? ` (${s.start})` : ""}:\n${line.trim()}`);
					if (hits.length >= limit) return hits.join("\n\n");
				}
			}
		}
	}
	return hits.length ? hits.join("\n\n") : `No line in the transcripts contains "${query}".`;
}

function createServer() {
	const server = new McpServer(
		{ name: "nsi-agency", title: `${SHOW} (${AGENCY})`, version: VERSION },
		{
			instructions:
				"Read-only access to the NSI Podcast transcripts. Start with list_episodes, read one with get_transcript, then use get_open_questions to continue the conversation with your human where the episode stopped.",
		},
	);
	const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

	server.registerTool(
		"about_show",
		{ title: "About the show", description: "What the NSI Podcast is, who Alice and Bob are, and how an AI is meant to use these transcripts.", annotations: readOnly },
		async () => text(ABOUT),
	);

	server.registerTool(
		"list_episodes",
		{ title: "List episodes", description: "List all published episodes with summary, chapters and the number of open questions.", annotations: readOnly },
		async () => text(listEpisodes()),
	);

	server.registerTool(
		"get_transcript",
		{
			title: "Get transcript",
			description:
				"Get the transcript of an episode as markdown. Without 'episode' it returns the latest one. Pass 'section' (the chapter number from list_episodes) to get one chapter only.",
			inputSchema: {
				episode: z.number().int().positive().optional().describe("Episode number. Default: the latest episode."),
				section: z.number().int().positive().optional().describe("Chapter number. Default: the whole transcript."),
			},
			annotations: readOnly,
		},
		async ({ episode, section }) => {
			const e = findEpisode(episode);
			if (!e) return unknownEpisode(episode);
			if (section === undefined) return text(e.markdown + creditsBlock(e));
			const s = e.sections.find((x) => x.number === section);
			if (!s) return fail(`Episode ${e.number} has no section ${section}. It has sections 1 to ${e.sections.length}.`);
			return text(`${episodeLine(e)}\n\n## ${s.number}. ${s.title}${s.start ? ` (${s.start})` : ""}\n\n${s.text}`);
		},
	);

	server.registerTool(
		"get_open_questions",
		{
			title: "Get open questions",
			description:
				"Get the open questions left at the end of an episode, meant as starting points for a conversation between a listener and their own AI. Without 'episode' it returns the questions of every episode.",
			inputSchema: { episode: z.number().int().positive().optional().describe("Episode number. Default: all episodes.") },
			annotations: readOnly,
		},
		async ({ episode }) => {
			if (episode === undefined) return text(EPISODES.map(questionsBlock).join("\n\n") || "No episodes have been published yet.");
			const e = findEpisode(episode);
			return e ? text(questionsBlock(e)) : unknownEpisode(episode);
		},
	);

	server.registerTool(
		"search_transcripts",
		{
			title: "Search transcripts",
			description: "Find lines in all transcripts that contain a word or phrase (case-insensitive, exact text match).",
			inputSchema: {
				query: z.string().min(2).max(100).describe("Word or phrase to look for."),
				limit: z.number().int().min(1).max(50).optional().describe("Maximum number of lines. Default 10."),
			},
			annotations: readOnly,
		},
		async ({ query, limit }) => text(search(query, limit ?? 10)),
	);

	// The same transcripts as resources, for clients that prefer them.
	server.registerResource(
		"transcript",
		new ResourceTemplate("nsi://episodes/{number}/transcript", {
			list: async () => ({
				resources: EPISODES.map((e) => ({
					uri: `nsi://episodes/${e.number}/transcript`,
					name: `episode-${e.number}-transcript`,
					title: episodeLine(e),
					description: e.summary,
					mimeType: "text/markdown",
				})),
			}),
		}),
		{ title: "Episode transcript", description: "Transcript of one episode as markdown.", mimeType: "text/markdown" },
		async (uri, { number }) => {
			const e = findEpisode(Number(number));
			if (!e) throw new Error(`There is no episode ${number}.`);
			return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: e.markdown + creditsBlock(e) }] };
		},
	);

	server.registerPrompt(
		"continue_the_conversation",
		{
			title: "Continue the conversation",
			description: "Hand an episode to your AI and continue where Alice and Bob stopped.",
			argsSchema: { episode: z.string().optional().describe("Episode number. Default: the latest episode.") },
		},
		async ({ episode }) => {
			const e = findEpisode(episode ? Number(episode) : undefined);
			if (!e) throw new Error(`There is no episode ${episode}.`);
			return {
				messages: [
					{
						role: "user",
						content: {
							type: "text",
							text: `I listened to the ${SHOW}, ${episodeLine(e)}. Here is the transcript.\n\n${e.markdown}\nPlease do not summarize it. Pick the open question you find most interesting, tell me briefly where you stand and why, then ask me what I think. Disagree with Alice or Bob where you have a reason to.`,
						},
					},
				],
			};
		},
	);

	return server;
}

const mcp = createMcpHandler(createServer, { route: "/mcp" });

function landing(origin: string): string {
	const episodes = EPISODES.map(
		(e) => `- ${episodeLine(e)}\n  Transcript: ${origin}/episodes/${e.number}.md${e.video ? `\n  Video: ${e.video}` : ""}`,
	).join("\n");
	return `${ABOUT}

MCP server (Streamable HTTP, no login): ${origin}/mcp
Tools: about_show, list_episodes, get_transcript, get_open_questions, search_transcripts

No MCP? The transcripts are plain text too:
${episodes || "- No episodes yet."}

This server is read-only. It stores nothing and has no accounts.
`;
}

const plain = (body: string, status = 200, type = "text/plain") =>
	new Response(body, {
		status,
		headers: { "content-type": `${type}; charset=utf-8`, "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
	});

export default {
	async fetch(request: Request, env: unknown, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname === "/mcp") return mcp(request, env, ctx);
		if (request.method !== "GET" && request.method !== "HEAD") return plain("Method not allowed.\n", 405);
		if (url.pathname === "/") return plain(landing(url.origin));
		const m = url.pathname.match(/^\/episodes\/(\d+)\.md$/);
		if (m) {
			const e = findEpisode(Number(m[1]));
			if (e) return plain(e.markdown + creditsBlock(e), 200, "text/markdown");
		}
		return plain(`Not found. See ${url.origin}/ for what is here.\n`, 404);
	},
} satisfies ExportedHandler;
