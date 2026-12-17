import assert from "node:assert/strict";
import test from "node:test";
import { checkText, checkTags, checkHashtags } from "./youtube.mts";

test("title and plain description reach their own limits, even beyond a short preview", () => {
  for (const [field, limit] of [["title", 100], ["description", 5000]]) {
    const at = "Night Ferry".padEnd(limit, "!");
    assert.deepEqual(checkText(field, at), { characters: limit, status: "within" });
    assert.deepEqual(checkText(field, at + "!"), { characters: limit + 1, status: "over" });
  }
});

test("flag disagreement across character measures without enforcing the old byte limit", () => {
  for (const [field, limit] of [["title", 100], ["description", 5000]]) {
    const emoji = "🎬".repeat(limit);
    const accent = "e\u0301".repeat(limit / 2);
    assert.deepEqual(checkText(field, emoji), { characters: limit, status: "review" });
    assert.deepEqual(checkText(field, emoji + "!"), { characters: limit + 1, status: "over" });
    assert.deepEqual(checkText(field, accent), { characters: limit, status: "within" });
    assert.deepEqual(checkText(field, accent + "!"), { characters: limit + 1, status: "review" });
  }
  const atOldByteLimit = "海".repeat(1666) + "AB";
  assert.equal(Buffer.byteLength(atOldByteLimit), 5000);
  assert.deepEqual(checkText("description", atOldByteLimit), { characters: 1668, status: "within" });
  assert.equal(Buffer.byteLength(atOldByteLimit + "!"), 5001);
  assert.deepEqual(checkText("description", atOldByteLimit + "!"), { characters: 1669, status: "within" });
});

test("both fields exclude angle brackets and lone surrogates", () => {
  for (const field of ["title", "description"]) {
    for (const symbol of ["<", ">", "\ud800", "\udfff"]) {
      assert.equal(checkText(field, "Ferry " + symbol).status, "invalid");
    }
    assert.equal(checkText(field, "Sea & Sand").status, "within");
  }
});

test("tag budget charges a separator and one quote pair per spaced tag before filtering", () => {
  const four = ["a", "b", "c", "d"].map(letter => letter.repeat(100));
  const tail = "Night Ferry Film".padEnd(94, "x");
  assert.deepEqual(checkTags([]).total, { characters: 0, status: "within" });
  assert.deepEqual(checkTags([...four, tail]).total, { characters: 500, status: "within" });
  assert.deepEqual(checkTags([...four, tail + "x"]).total, { characters: 501, status: "over" });
  assert.deepEqual(checkTags([...four, tail.slice(1) + "🎬"]).total, { characters: 500, status: "review" });
  assert.equal(checkTags([...four, tail, tail]).total.status, "over");
});

test("silent tag drops apply only within the total budget", () => {
  const hundred = "x".repeat(100);
  assert.deepEqual(checkTags([hundred, hundred + "x", "A", "é", "海", "éé", "海", "🎬".repeat(100)]).items,
    ["within", "drop", "drop", "drop", "within", "within", "drop", "review"]);
  assert.equal(checkTags(Array(5).fill(hundred)).items, undefined);
});

test("count hashtag tokens across the video, independent of display and video tags", () => {
  const title = ["#NightFerry"];
  const description = Array.from({ length: 59 }, (_, n) => "#Scene" + (n + 1));
  for (const n of [3, 4, 59]) {
    assert.equal(checkHashtags(title, description.slice(0, n)), "within");
  }
  assert.equal(checkHashtags(title, [...description, "#Premiere"]), "ignored");
  assert.equal(checkHashtags([], ["#Night Ferry"]), "invalid");
  assert.equal(checkHashtags([], ["NightFerry"]), "invalid");
  assert.equal(checkHashtags([], ["#"]), "invalid");
});

test("a snippet update needs a title, while an empty description fits its budget", () => {
  assert.equal(checkText("title", "").status, "invalid");
  assert.equal(checkText("description", "").status, "within");
});
