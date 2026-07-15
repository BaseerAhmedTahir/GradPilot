import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./auth";

describe("loginSchema", () => {
  it("accepts a valid email and password", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
      password: "longenough",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "longenough",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a password shorter than 8 characters", () => {
    const result = loginSchema.safeParse({
      email: "user@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });
});

describe("signupSchema", () => {
  it("accepts a valid signup payload", () => {
    const result = signupSchema.safeParse({
      name: "Baseer",
      email: "user@example.com",
      password: "longenough",
    });
    expect(result.success).toBe(true);
  });

  it("trims the name and rejects when it is empty", () => {
    const result = signupSchema.safeParse({
      name: "   ",
      email: "user@example.com",
      password: "longenough",
    });
    expect(result.success).toBe(false);
  });

  it("rejects names over 100 characters", () => {
    const result = signupSchema.safeParse({
      name: "x".repeat(101),
      email: "user@example.com",
      password: "longenough",
    });
    expect(result.success).toBe(false);
  });
});
