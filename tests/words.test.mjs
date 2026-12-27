import assert from "node:assert/strict";
import test from "node:test";
import { formatAmount } from "../app/plan.ts";
import { toSharedDish } from "../app/share.ts";
import { en, oneLetterEach, plainLetters, savedFamily, vi } from "../app/words.ts";

test("Vietnamese names go back to the saved English ones, and other names stay as typed", () => {
  assert.equal(savedFamily("việt nam"), "Vietnamese");
  assert.equal(savedFamily("vietnamese"), "Vietnamese");
  assert.equal(savedFamily("Hợp mọi món"), "Neutral");
  assert.equal(savedFamily("Món Huế"), "Món Huế");
});

test("searching without accents finds every Vietnamese letter", () => {
  assert.equal(plainLetters("Thịt kho trứng CÚT, đậu hũ, lẩu, bưởi, sẵn, để, thử, ỷ"), "thit kho trung cut, dau hu, lau, buoi, san, de, thu, y");
});

test("letters in loose pieces become one letter, also in a shared dish", () => {
  const loose = "Để thử ắ".normalize("NFD");
  assert.notEqual(loose, "Để thử ắ");
  assert.equal(oneLetterEach(loose), "Để thử ắ");
  const shared = toSharedDish({ name: loose, type: "main", ingredients: [{ name: "Ổi".normalize("NFD"), amount: 1 }] });
  assert.equal(shared.name, "Để thử ắ");
  assert.equal(shared.ingredients[0].name, "Ổi");
});

test("dates and amounts read right in both languages", () => {
  const days = [new Date(2026, 11, 28), new Date(2027, 0, 3)];
  assert.equal(en.weekLabel(...days), "December 28—January 3");
  assert.equal(vi.weekLabel(...days), "28 tháng 12 — 3 tháng 1");
  assert.equal(vi.weekLabel(new Date(2026, 11, 21), new Date(2026, 11, 27)), "21—27 tháng 12");
  assert.equal(vi.hour(14), "2 giờ chiều");
  assert.equal(vi.hour(20), "8 giờ tối");
  assert.equal(en.hour(20), "8 pm");
  assert.equal(formatAmount({ amount: 1.5, unit: "cup" }, vi), "1½ cốc");
  assert.equal(formatAmount({ amount: 1.5, unit: "cup" }), "1½ cup");
});
