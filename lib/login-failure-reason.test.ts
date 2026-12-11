import { describe, expect, it } from "vitest";
import { loginFailureReason } from "./login-failure-reason";

describe("loginFailureReason", () => {
  it("erkennt falsche Zugangsdaten am Code und an der Meldung", () => {
    expect(loginFailureReason({ code: "invalid_credentials", message: "x" })).toBe("invalid_credentials");
    expect(loginFailureReason({ message: "Invalid login credentials" })).toBe("invalid_credentials");
  });
  it("erkennt nicht bestätigte E-Mail, Sperre und Rate-Limit", () => {
    expect(loginFailureReason({ code: "email_not_confirmed", message: "" })).toBe("not_confirmed");
    expect(loginFailureReason({ code: "user_banned", message: "" })).toBe("blocked");
    expect(loginFailureReason({ code: "over_request_rate_limit", message: "" })).toBe("rate_limit");
  });
  it("fällt sonst auf other zurück", () => {
    expect(loginFailureReason({ message: "Database error" })).toBe("other");
  });
});
