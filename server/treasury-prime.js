/*
 * Treasury Prime integration gate.
 * Keep disabled until written program/sponsor-bank approval and production access.
 * Do not place API secrets in browser code or source control.
 */
function getTreasuryPrimeConfig() {
  if (process.env.TREASURY_PRIME_PROGRAM_APPROVED !== "true") {
    throw new Error("Treasury Prime is locked pending written program approval.");
  }
  const keyId = process.env.TREASURY_PRIME_API_KEY_ID;
  const secret = process.env.TREASURY_PRIME_API_SECRET;
  if (!keyId || !secret) throw new Error("Server-side Treasury Prime credentials are not configured.");
  const production = process.env.TREASURY_PRIME_ENV === "production";
  return {
    keyId,
    secret,
    baseUrl: production ? "https://api.treasuryprime.com" : "https://api.sandbox.treasuryprime.com"
  };
}
module.exports = { getTreasuryPrimeConfig };
