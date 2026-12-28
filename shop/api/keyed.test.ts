import { expect, it } from "vitest";
import { makeKeyed } from "./keyed";
import type { Result } from "./types";

type Answer = Result<null> | Error;
const failure = (error: "unavailable" | "failed" | "invalid"): Result<null> => ({ ok: false, error, message: "" });

/** Saves that give these answers in turn, then succeed. `keys` are the keys that were sent. */
function shop(...answers: Answer[]) {
  const keys: string[] = [];
  let made = 0;
  const keyed = makeKeyed(() => `k${++made}`);
  const send = async (key: string): Promise<Result<null>> => {
    keys.push(key);
    const answer = answers.shift() ?? { ok: true, data: null };
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const accept = keyed("quote", (key: string, id: number) => send(key + "/accept/" + id));
  const undo = keyed("quote", (key: string, id: number) => send(key + "/undo/" + id));
  const pay = keyed("payment", (key: string, input: { amount: number }) => send(key + "/pay/" + input.amount));
  return { accept, undo, pay, keys };
}

it("uses the same key again only while it isn't known whether the save arrived", async () => {
  const { pay, keys } = shop(new Error("no connection"), failure("unavailable"), failure("failed"));
  await expect(pay({ amount: 5 })).rejects.toThrow();
  for (let i = 0; i < 3; i++) await pay({ amount: 5 }); // the last one is saved
  await pay({ amount: 5 }); // the same thing on purpose
  expect(keys).toEqual(["k1/pay/5", "k1/pay/5", "k1/pay/5", "k1/pay/5", "k2/pay/5"]);
});

it("keeps different saves apart", async () => {
  const { accept, undo, keys } = shop(failure("unavailable"), failure("unavailable"));
  await accept(1); await undo(1); await accept(2); await accept(1);
  expect(keys).toEqual(["k1/accept/1", "k2/undo/1", "k3/accept/2", "k1/accept/1"]);
});

it("gives a new key once a later save to the same record has worked", async () => {
  const { accept, undo, keys } = shop(failure("unavailable"));
  await accept(1); await undo(1); await accept(1);
  expect(keys).toEqual(["k1/accept/1", "k2/undo/1", "k3/accept/1"]);
});

it("sends a double tap with one key", async () => {
  const { pay, keys } = shop();
  await Promise.all([pay({ amount: 5 }), pay({ amount: 5 })]);
  expect(keys).toEqual(["k1/pay/5", "k1/pay/5"]);
});

it("starts fresh after a refusal", async () => {
  const { pay, keys } = shop(failure("invalid"));
  await pay({ amount: 5 }); await pay({ amount: 5 });
  expect(keys).toEqual(["k1/pay/5", "k2/pay/5"]);
});
