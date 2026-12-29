import { describe, expect, it } from "vitest";
import { decideSupply, formatPlaceOfSupply, placeOfSupplyCode } from "./gst";

describe("place of supply", () => {
  it("parses the stored format", () => {
    expect(placeOfSupplyCode("24-Gujarat")).toBe("24");
    expect(placeOfSupplyCode("27")).toBe("27");
    expect(placeOfSupplyCode("Gujarat")).toBeNull();
    expect(placeOfSupplyCode("99-Nowhere")).toBeNull();
    expect(placeOfSupplyCode(null)).toBeNull();
  });
  it("formats a code", () => {
    expect(formatPlaceOfSupply("27")).toBe("27-Maharashtra");
    expect(formatPlaceOfSupply("99")).toBeNull();
  });
});

describe("decideSupply", () => {
  it("same state: CGST + SGST", () => {
    const d = decideSupply({ supplierStateCode: "24", clientStateCode: "24" });
    expect(d).toMatchObject({ ok: true, isInterstate: false, place: "24-Gujarat" });
  });
  it("different state: IGST", () => {
    const d = decideSupply({ supplierStateCode: "24", clientStateCode: "27" });
    expect(d).toMatchObject({ ok: true, isInterstate: true, place: "27-Maharashtra" });
  });
  it("an edited place of supply overrides the client's state", () => {
    expect(decideSupply({ supplierStateCode: "24", clientStateCode: "27", placeOfSupply: "24-Gujarat" })).toMatchObject({ ok: true, isInterstate: false });
    expect(decideSupply({ supplierStateCode: "24", clientStateCode: "24", placeOfSupply: "27-Maharashtra" })).toMatchObject({ ok: true, isInterstate: true });
  });
  it("requires the client's state when no place of supply is chosen", () => {
    const d = decideSupply({ supplierStateCode: "24", clientStateCode: null });
    expect(d.ok).toBe(false);
  });
  it("a chosen place of supply is enough without a client state", () => {
    expect(decideSupply({ supplierStateCode: "24", clientStateCode: null, placeOfSupply: "29-Karnataka" })).toMatchObject({ ok: true, isInterstate: true });
  });
  it("requires the company's own state", () => {
    expect(decideSupply({ supplierStateCode: null, clientStateCode: "24" }).ok).toBe(false);
  });
  it("rejects an invalid place of supply", () => {
    expect(decideSupply({ supplierStateCode: "24", clientStateCode: "24", placeOfSupply: "Atlantis" }).ok).toBe(false);
  });
});
