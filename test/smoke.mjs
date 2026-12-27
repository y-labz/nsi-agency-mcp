// Smoke test with the official MCP client, against a running server.
// Usage: npm run dev (in another terminal), then npm test
// Or against a deployment: MCP_URL=https://.../mcp npm test
import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

const url = new URL(process.env.MCP_URL ?? "http://localhost:8787/mcp");
const client = new Client({ name: "nsi-smoke-test", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(url));

const call = async (name, args = {}) => {
	const r = await client.callTool({ name, arguments: args });
	return { text: r.content.map((c) => c.text).join("\n"), isError: !!r.isError };
};

const tools = (await client.listTools()).tools;
assert.deepEqual(tools.map((t) => t.name).sort(), ["about_show", "get_open_questions", "get_transcript", "list_episodes", "search_transcripts"]);
for (const t of tools) assert.equal(t.annotations?.readOnlyHint, true, `${t.name} must be read-only`);

assert.match((await call("about_show")).text, /not only for humans/);
assert.match((await call("list_episodes")).text, /Episode 1: /);
assert.match((await call("list_episodes")).text, /Video: https:\/\/youtu\.be\//);

const latest = await call("get_transcript");
assert.match(latest.text, /Watch out for product managers/, "without a number, the latest episode");
assert.match((await call("list_episodes")).text, /Episode 2: /);

const full = await call("get_transcript", { episode: 1 });
assert.match(full.text, /Watch out for beavers/);
assert.match(full.text, /## Credits/);
assert.doesNotMatch(full.text, /^---$/m, "front matter must not leak");

const one = await call("get_transcript", { episode: 1, section: 2 });
assert.match(one.text, /nutria/);
assert.doesNotMatch(one.text, /Monday/);

assert.equal((await call("get_transcript", { episode: 99 })).isError, true);
assert.equal((await call("get_transcript", { episode: 1, section: 99 })).isError, true);

const q = await call("get_open_questions", { episode: 1 });
assert.equal(q.text.split("\n").filter((l) => /^\d+\. /.test(l)).length, 4);

assert.match((await call("search_transcripts", { query: "RÜCKSICHT" })).text, /section 7/);
assert.match((await call("search_transcripts", { query: "zebra" })).text, /No line/);

const resources = (await client.listResources()).resources;
assert.ok(resources.length >= 1);
const res = await client.readResource({ uri: "nsi://episodes/1/transcript" });
assert.match(res.contents[0].text, /Christmas night/);

const prompt = await client.getPrompt({ name: "continue_the_conversation", arguments: {} });
assert.match(prompt.messages[0].content.text, /Open questions/);

console.log(`ok: ${tools.length} tools, ${resources.length} resource(s), protocol ${client.getNegotiatedProtocolVersion?.() ?? "?"} at ${url}`);
await client.close();
