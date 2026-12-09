import { afterEach, describe, expect, it, vi } from "vitest";
import { countInRange, pwnedCount, sha1Upper } from "./pwned";

// SHA-1 von "password" = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const PREFIX = "5BAA6";
const SUFFIX = "1E4C9B93F3F0682250B6CF8331B7EE68FD8";

describe("sha1Upper", () => {
  it("liefert den SHA-1-Hash in Großbuchstaben", () => {
    expect(sha1Upper("password")).toBe(PREFIX + SUFFIX);
  });
});

describe("countInRange", () => {
  const body = ["0018A45C4D1DEF81644B54AB7F969B88D65:1", `${SUFFIX}:10434004`, "011053FD0102E94D6AE2F8B83D76FAF94F6:0"].join("\r\n");

  it("findet das Suffix und gibt die Anzahl zurück", () => {
    expect(countInRange(body, SUFFIX)).toBe(10434004);
  });
  it("ist unabhängig von Groß-/Kleinschreibung", () => {
    expect(countInRange(body, SUFFIX.toLowerCase())).toBe(10434004);
  });
  it("gibt 0 zurück, wenn das Suffix fehlt oder nur als Padding (Anzahl 0) vorkommt", () => {
    expect(countInRange(body, "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF")).toBe(0);
    expect(countInRange(body, "011053FD0102E94D6AE2F8B83D76FAF94F6")).toBe(0);
  });
});

describe("pwnedCount", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("schickt nur das 5-stellige Präfix und wertet die Antwort aus", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(`${SUFFIX}:3\r\nABC:1`));
    vi.stubGlobal("fetch", fetchMock);
    expect(await pwnedCount("password")).toBe(3);
    expect(fetchMock).toHaveBeenCalledWith("https://api.pwnedpasswords.com/range/" + PREFIX, expect.anything());
  });

  it("gibt null zurück, wenn der Dienst nicht erreichbar ist", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await pwnedCount("password")).toBeNull();
  });

  it("gibt null zurück bei HTTP-Fehlern", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 503 })));
    expect(await pwnedCount("password")).toBeNull();
  });
});
