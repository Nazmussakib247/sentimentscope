// @vitest-environment node
import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password hashing (PBKDF2)", () => {
  it("hashes and verifies a correct password", async () => {
    const rec = await hashPassword("s3cret-password");
    expect(rec.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.salt).toMatch(/^[0-9a-f]{32}$/);
    await expect(verifyPassword("s3cret-password", rec)).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const rec = await hashPassword("correct");
    await expect(verifyPassword("incorrect", rec)).resolves.toBe(false);
  });

  it("uses a unique salt per hash", async () => {
    const a = await hashPassword("same");
    const b = await hashPassword("same");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it("never stores the plaintext password", async () => {
    const rec = await hashPassword("plaintext-check");
    expect(JSON.stringify(rec)).not.toContain("plaintext-check");
  });
});
