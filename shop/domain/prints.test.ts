import { expect, it } from "vitest";
import { suggestPrint } from "./prints";

const keychain = { printMinutes: 45, filaments: [{ spoolId: 1, gramsPerPiece: 1_200 }], supplies: [{ supplyId: 7, amountPerPiece: 100 }, { supplyId: 8, amountPerPiece: 30 }] };

it("fills in the whole order (US2 AC1)", () =>
  expect(suggestPrint(keychain, 10, 0)).toEqual({ printMinutes: 450, filaments: [{ spoolId: 1, grams: 12_000 }], supplies: [{ supplyId: 7, amount: 1_000 }, { supplyId: 8, amount: 300 }] }));
it("uses filament and time for failed pieces, but no supplies (D5)", () => {
  expect(suggestPrint(keychain, 0, 10)).toEqual({ printMinutes: 450, filaments: [{ spoolId: 1, grams: 12_000 }], supplies: [] });
  expect(suggestPrint(keychain, 2, 1)).toMatchObject({ printMinutes: 135, filaments: [{ grams: 3_600 }], supplies: [{ amount: 200 }, { amount: 60 }] });
});
