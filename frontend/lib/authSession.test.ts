import { describe, expect, it } from "vitest";
import { parseAuthSession } from "./authSession";
const session = {
  accessToken: "token",
  user: {
    id: "u1",
    email: "test@example.test",
    fullName: null,
    role: "PROPERTY_DEVELOPER",
    developerId: "d1",
  },
};
describe("session validation", () => {
  it("normalizes provider roles and nullable names", () => {
    expect(parseAuthSession(session).user).toMatchObject({
      role: "DEVELOPER",
      fullName: "",
      developerId: "d1",
    });
  });
  it.each(["OWNER", "SUPER_ADMIN", "", null])(
    "rejects unsupported external roles %s",
    (role) => {
      expect(() =>
        parseAuthSession({ ...session, user: { ...session.user, role } }),
      ).toThrow();
    },
  );
  it("rejects malformed token and user payloads", () => {
    expect(() => parseAuthSession({ user: session.user })).toThrow();
    expect(() =>
      parseAuthSession({ accessToken: "token", user: null }),
    ).toThrow();
  });
});
