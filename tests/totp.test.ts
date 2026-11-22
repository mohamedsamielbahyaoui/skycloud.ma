import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, openSecret, sealSecret, totp, verifyTotp } from "../src/lib/totp";

describe("double authentification (TOTP)", () => {
  // Vecteur de test officiel RFC 6238 (SHA-1, secret « 12345678901234567890 », T = 59 s → 94287082 → 287082 sur 6 chiffres)
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("code conforme à la RFC 6238", () => expect(totp(secret, 59_000)).toBe("287082"));
  it("base32 aller-retour", () => expect(base32Decode(secret).toString()).toBe("12345678901234567890"));
  it("accepte le code courant et le précédent, refuse les autres", () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(secret, totp(secret, now), now)).toBe(true);
    expect(verifyTotp(secret, totp(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totp(secret, now - 120_000), now)).toBe(false);
    expect(verifyTotp(secret, "12a456", now)).toBe(false);
  });
  it("secret chiffré puis relu", () => expect(openSecret(sealSecret(secret))).toBe(secret));
});
