import { describe, it, expect } from "vitest";
import { proxy } from "./proxy";
describe("protected shell proxy", () => {
  it("lets API-host session restoration decide identity instead of assuming a shared cookie", () => {
    const response = proxy();
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });
});
