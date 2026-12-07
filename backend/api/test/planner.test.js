import assert from "node:assert/strict";
import test from "node:test";
import { parsePlan } from "../src/services/planner.ts";

test("parses JSON wrapped in a code fence and extra text", () => {
	const plan = parsePlan('Sure!\n```json\n{"reply":"Here you go.","ideas":[{"title":"Ramen","details":"Warm bowls.","placeQuery":"ramen restaurant"},{"title":"Movie night","details":"At home.","placeQuery":null}]}\n```');
	assert.equal(plan.reply, "Here you go.");
	assert.deepEqual(plan.ideas.map((i) => [i.title, i.placeQuery]), [["Ramen", "ramen restaurant"], ["Movie night", null]]);
});

test("drops ideas without a title, trims long text and caps at five", () => {
	const ideas = [{ details: "no title" }, ...Array.from({ length: 7 }, (_, i) => ({ title: `Idea ${i}  `, details: "x".repeat(300), placeQuery: "" }))];
	const plan = parsePlan(JSON.stringify({ ideas }));
	assert.equal(plan.ideas.length, 5);
	assert.equal(plan.ideas[0].title, "Idea 0");
	assert.equal(plan.ideas[0].details.length, 200);
	assert.equal(plan.ideas[0].placeQuery, null);
	assert.match(plan.reply, /5 ideas/);
});

test("rejects answers with no JSON or no ideas", () => {
	assert.throws(() => parsePlan("I can't help with that."), /did not return JSON/);
	assert.throws(() => parsePlan('{"reply":"hi","ideas":[]}'), /no usable ideas/);
});
