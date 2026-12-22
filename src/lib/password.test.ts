import { describe, expect, it } from "vitest";
import { generatePassword } from "./password";

describe("generatePassword", () => {
  it("has the requested length and every character group", () => {
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword();
      expect(pw).toHaveLength(12);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[2-9]/);
      expect(pw).toMatch(/[@#$%&*!?]/);
    }
  });

  it("never uses look-alike characters", () => {
    const sample = Array.from({ length: 300 }, () => generatePassword(16)).join("");
    expect(sample).not.toMatch(/[0O1lI]/);
  });

  it("is random and rejects short lengths", () => {
    const set = new Set(Array.from({ length: 100 }, () => generatePassword()));
    expect(set.size).toBe(100);
    expect(() => generatePassword(6)).toThrow();
  });
});
