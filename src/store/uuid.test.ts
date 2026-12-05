import { describe, expect, it } from "vitest";
import { UUID_PATTERN, uuidv7 } from "./uuid";

describe("uuidv7", () => {
  it("puts the time first and marks version 7 and the RFC variant", () => {
    const id = uuidv7(0x0190_1234_5678, (bytes) => bytes.fill(0xff));
    expect(id).toBe("01901234-5678-7fff-bfff-ffffffffffff");
    expect(id).toMatch(UUID_PATTERN);
  });

  it("gives a different id each time", () => {
    expect(uuidv7()).not.toBe(uuidv7());
  });
});
