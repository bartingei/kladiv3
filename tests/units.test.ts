import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { countyNames, deliveryFor, isCounty, joinAddress, splitAddress } from "@/lib/delivery";
import { emailProblem, orderConfirmationEmail } from "@/lib/email";
import { normalisePhone, parseOrderNumber, safePath, slugify } from "@/lib/format";
import { darajaPassword, isMpesaCallbackKey, isPaystackSignature, mpesaCallbackKey } from "@/lib/payments";
import { promotionProblem, totals, type Promotion } from "@/lib/promotions";

const promo = (p: Partial<Promotion>): Promotion => ({
  id: 1, code: "X", type: "percent", value: 10, minSubtotal: 0, maxUses: null, uses: 0, startsAt: null, endsAt: null, active: true, createdAt: new Date(), ...p,
});

describe("formatting", () => {
  it("reads the ways people write Kenyan numbers", () => {
    for (const n of ["0712345678", "+254 712 345 678", "254712345678", "712-345-678"]) expect(normalisePhone(n)).toBe("254712345678");
    expect(normalisePhone("0112345678")).toBe("254112345678");
    for (const n of ["0212345678", "07123", "", "hello", "+1 712 345 6789"]) expect(normalisePhone(n)).toBeNull();
  });
  it("reads order numbers", () => {
    expect(parseOrderNumber("k00012")).toBe(12);
    expect(parseOrderNumber("#12")).toBe(12);
    expect(parseOrderNumber("abc")).toBeNull();
  });
  it("makes clean addresses", () => expect(slugify("Men's Café  Shirt!")).toBe("mens-cafe-shirt"));
  it("does not redirect to other sites", () => {
    expect(safePath("/cart?x=1")).toBe("/cart?x=1");
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)", null]) expect(safePath(bad)).toBe("/account");
  });
});

describe("delivery", () => {
  it("takes the fee from the county", () => {
    expect(countyNames).toHaveLength(47);
    expect(deliveryFor("Nairobi").id).toBe("nairobi");
    for (const county of countyNames.filter((c) => c !== "Nairobi")) expect(deliveryFor(county).id).toBe("countrywide");
    for (const wrong of ["", "nairobi", "toString"]) expect(isCounty(wrong)).toBe(false);
  });
  it("keeps the county in the address and takes it out again", () => {
    for (const county of countyNames) expect(splitAddress(joinAddress("Main Road 1", county))).toEqual({ address: "Main Road 1", county });
    expect(joinAddress("Kilimani, Nairobi", "Nairobi")).toBe("Kilimani, Nairobi");
    expect(splitAddress("Nairobi")).toEqual({ address: "Nairobi", county: "" });
  });
});

describe("email problems", () => {
  it("says what to do about Resend's answers", () => {
    expect(emailProblem("Invalid `from` field. The email address needs to follow the `email@example.com` format.")).toMatch("EMAIL_FROM");
    expect(emailProblem("You can only send testing emails to your own email address (a@example.com).")).toMatch("resend.com/domains");
    expect(emailProblem("You can only send testing emails to your own email address (a@example.com).")).not.toMatch("a@example.com");
    expect(emailProblem("The example.com domain is not verified.")).toMatch("not confirmed");
    expect(emailProblem("API key is invalid")).toMatch("RESEND_API_KEY");
  });
});

describe("discounts", () => {
  it("works out each type and never goes below zero", () => {
    expect(totals(1999, 250, promo({}))).toMatchObject({ discount: 200, total: 2049 });
    expect(totals(300, 250, promo({ type: "fixed", value: 500 }))).toMatchObject({ discount: 300, total: 250 });
    expect(totals(1000, 250, promo({ type: "free_delivery" }))).toMatchObject({ deliveryFee: 0, total: 1000 });
  });
  it("checks dates, limits and minimum spend", () => {
    const now = new Date("2026-06-01");
    expect(promotionProblem(promo({}), 1, now)).toBeNull();
    expect(promotionProblem(undefined, 1, now)).toMatch("not valid");
    expect(promotionProblem(promo({ endsAt: now }), 1, now)).toMatch("ended");
    expect(promotionProblem(promo({ startsAt: new Date("2026-07-01") }), 1, now)).toMatch("not started");
    expect(promotionProblem(promo({ maxUses: 2, uses: 2 }), 1, now)).toMatch("fully used");
    expect(promotionProblem(promo({ minSubtotal: 500 }), 499, now)).toMatch("Ksh. 500");
  });
});

describe("payment security", () => {
  it("accepts only its own callback address per payment", () => {
    expect(isMpesaCallbackKey("a", mpesaCallbackKey("a"))).toBe(true);
    expect(isMpesaCallbackKey("b", mpesaCallbackKey("a"))).toBe(false);
  });
  it("checks Paystack's signature", () => {
    const body = '{"event":"charge.success"}';
    expect(isPaystackSignature(body, createHmac("sha512", "sk_test_unit").update(body).digest("hex"))).toBe(true);
    expect(isPaystackSignature(body + " ", createHmac("sha512", "sk_test_unit").update(body).digest("hex"))).toBe(false);
    expect(isPaystackSignature(body, null)).toBe(false);
  });
  it("stamps M-Pesa requests in Nairobi time", () => expect(darajaPassword(new Date("2026-01-01T22:30:05Z")).Timestamp).toBe("20260102013005"));
});

it("escapes what customers type in emails", () => {
  const order = { number: 1, name: "<script>x</script>", email: "a@example.com", token: "t", subtotal: 1, discount: 0, deliveryFee: 0, total: 1, address: "<b>" } as never;
  expect(orderConfirmationEmail(order, []).html).not.toMatch(/<script>|<b>/);
});
