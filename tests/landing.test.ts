import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { arcSlot, films, wrapIndex } from "@/app/_landing-tempo/films";
import { advance, cues, example, initialBoard, manualBoard, takeOver, titles } from "@/app/_landing-tempo/studio/walkthrough";

test("the arc advances continuously through all five local studies and wraps offstage", () => {
  for (const [i, film] of films.entries()) {
    expect(existsSync("public" + film.poster)).toBe(true);
    expect(existsSync("public" + film.video)).toBe(true);
    expect(arcSlot(i, i)).toEqual({ slot: 0, crop: 0, spread: 0 });
    expect(arcSlot(i, i + .5).slot).toBe(-.5);
    expect(arcSlot(i, i + films.length)).toEqual(arcSlot(i, i));
    expect(arcSlot(wrapIndex(i + 1), i).slot).toBe(1);
    expect(arcSlot(wrapIndex(i - 1), i).slot).toBe(-1);
  }
  expect(existsSync("public/landing/proof/blue-hour.webp")).toBe(true);
});

test("the prepared example starts once, drops a reference, types, chooses, edits and stops on review", () => {
  let board = initialBoard;
  expect(board.copy.topic).toBe("");
  expect(board.copy.reference).toBe(false);
  const stages = new Set<string>();
  for (let i = 0; i < cues.length; i++) {
    stages.add(board.copy.stage);
    if (board.copy.topic) expect(board.copy.reference).toBe(true);
    if (board.copy.stage === "Titles") expect(board.copy.topic).toBe(example.topic);
    const manual = takeOver(board, { title: "My own title", description: "My words" });
    expect(advance(manual)).toBe(manual);
    expect(manual.copy.title).toBe("My own title");
    expect(takeOver(board).copy).toEqual(board.copy);
    board = advance(board);
  }
  expect([...stages]).toEqual(["Brief", "Titles", "Edit", "Review"]);
  expect(board.copy.title).toBe(titles[1] + " (Short Film)");
  expect(board.cue).toBeNull();
  expect(advance(board)).toBe(board);
});

test("the first interaction disarms the walkthrough, including before the first timed cue", () => {
  const manual = takeOver(initialBoard);
  expect(advance(manual)).toBe(manual);
  expect(manual.copy).toEqual(initialBoard.copy);
  const typing = takeOver(advance(initialBoard), { topic: "An acoustic set" });
  expect(advance(typing).copy.topic).toBe("An acoustic set");
  expect(advance(manualBoard)).toBe(manualBoard);
  expect(manualBoard.copy.topic).toBe(example.topic);
});

test("changing the topic or model cannot generate or replace release copy", () => {
  const manual = takeOver(initialBoard, { topic: "Another song", model: "Gemini" });
  const next = takeOver(manual, { stage: "Titles" });
  expect(next.copy.title).toBe(example.title);
  expect(next.copy.description).toBe(example.description);
  expect(advance(next)).toBe(next);
});
