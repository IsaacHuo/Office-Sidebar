import { describe, expect, it } from "vitest";
import { decide, defaultPolicy, hostFromOffice, type RiskTag } from "../src/index.ts";

describe("hostFromOffice", () => {
  it("maps Office host names", () => {
    expect(hostFromOffice("Excel")).toBe("excel");
    expect(hostFromOffice("Word")).toBe("word");
    expect(hostFromOffice("PowerPoint")).toBe("powerpoint");
  });
  it("falls back to browser for unknown or missing hosts", () => {
    expect(hostFromOffice(null)).toBe("browser");
    expect(hostFromOffice("Outlook")).toBe("browser");
  });
});

describe("decide", () => {
  const policy = defaultPolicy();
  it("allows reads and plain writes", () => {
    expect(decide("get_range", ["read"], policy)).toBe("allow");
    expect(decide("set_range", ["write"], policy)).toBe("allow");
  });
  it.each<RiskTag>(["overwrite", "delete", "code", "network", "bulk"])("asks for %s", (tag) => {
    expect(decide("t", ["write", tag], policy)).toBe("ask");
  });
  it("honours session allowance for overwrite", () => {
    const p = { ...policy, sessionAllowed: new Set(["set_range"]) };
    expect(decide("set_range", ["overwrite"], p)).toBe("allow");
  });
  it("never lets session allowance cover code or network", () => {
    const p = { ...policy, sessionAllowed: new Set(["run_js", "fetch"]) };
    expect(decide("run_js", ["code"], p)).toBe("ask");
    expect(decide("fetch", ["network"], p)).toBe("ask");
  });
});
