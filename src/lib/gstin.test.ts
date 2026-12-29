import { describe, expect, it } from "vitest";
import { gstinProblem } from "./gstin";
import { findDuplicateClients, normalizePhone } from "./duplicate-clients";

const OWN = "24ABVCS4947F1ZT";

describe("gstinProblem", () => {
  it("allows empty", () => expect(gstinProblem("", OWN)).toBeNull());
  it("accepts a valid GSTIN", () => expect(gstinProblem("27AAPFU0939F1ZV", OWN)).toBeNull());
  it("rejects bad format", () => {
    for (const bad of ["365476254823", "24ABVCS4947F1Z", "ABVCS4947F1ZT24", "24abvcs4947f1zx!"]) expect(gstinProblem(bad, OWN)).toMatch(/Invalid GSTIN/);
  });
  it("rejects the company's own GSTIN, ignoring case and spaces", () => {
    expect(gstinProblem(OWN, OWN)).toMatch(/same as your company/);
    expect(gstinProblem(" 24abvcs4947f1zt ", OWN)).toMatch(/same as your company/);
  });
});

describe("duplicate clients", () => {
  const existing = [
    { id: "1", client_name: "AJAZ HUSAIN", phone: "+91 99749 58785", email: null, gstin: "24AJMPL7263M1ZN" },
    { id: "2", client_name: "Pallav Patel", phone: "7984717501", email: "Shreedharsales056@gmail.com", gstin: null },
  ];
  it("normalises phones", () => {
    expect(normalizePhone("+91 99749 58785")).toBe("9974958785");
    expect(normalizePhone("099749 58785")).toBe("9974958785");
    expect(normalizePhone("123")).toBeNull();
  });
  it("matches by phone in a different format", () => {
    expect(findDuplicateClients({ phone: "9974958785" }, existing)).toEqual([{ id: "1", client_name: "AJAZ HUSAIN", reasons: ["phone"] }]);
  });
  it("matches by email ignoring case", () => {
    expect(findDuplicateClients({ email: "shreedharsales056@GMAIL.com" }, existing)[0].reasons).toEqual(["email"]);
  });
  it("matches by GSTIN and reports every reason", () => {
    const m = findDuplicateClients({ gstin: "24ajmpl7263m1zn", phone: "+919974958785" }, existing);
    expect(m[0].reasons).toEqual(["phone", "GSTIN"]);
  });
  it("does not match itself or empty fields", () => {
    expect(findDuplicateClients({ id: "1", phone: "9974958785" }, existing)).toEqual([]);
    expect(findDuplicateClients({ phone: "", email: "", gstin: "" }, existing)).toEqual([]);
  });
});
