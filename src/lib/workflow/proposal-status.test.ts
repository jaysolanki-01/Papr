import { describe, expect, it } from "vitest";
import { canDo, IMPORT_STATUSES, proposalContentProblem } from "./proposal-status";

describe("proposal workflow: Draft > Pending Approval > Approved > Sent > Accepted > Invoice", () => {
  it("submit only from draft or changes requested", () => {
    expect(canDo("submit", "draft")).toBe(true);
    expect(canDo("submit", "changes_requested")).toBe(true);
    for (const s of ["pending_approval", "approved", "sent", "accepted", "cancelled"]) expect(canDo("submit", s)).toBe(false);
  });
  it("approve and request changes only from pending approval", () => {
    expect(canDo("approve", "pending_approval")).toBe(true);
    expect(canDo("requestChanges", "pending_approval")).toBe(true);
    for (const s of ["draft", "approved", "sent", "accepted", "changes_requested"]) expect(canDo("approve", s)).toBe(false);
  });
  it("a pending proposal cannot be accepted or converted", () => {
    expect(canDo("accept", "pending_approval")).toBe(false);
    expect(canDo("convert", "pending_approval")).toBe(false);
  });
  it("send only from approved (re-send from sent)", () => {
    expect(canDo("send", "approved")).toBe(true);
    expect(canDo("send", "sent")).toBe(true);
    for (const s of ["draft", "pending_approval", "accepted"]) expect(canDo("send", s)).toBe(false);
    expect(canDo("markSent", "approved")).toBe(true);
    expect(canDo("markSent", "draft")).toBe(false);
  });
  it("accept (owner or client signature) only from sent", () => {
    expect(canDo("accept", "sent")).toBe(true);
    for (const s of ["draft", "pending_approval", "approved", "changes_requested", "accepted", "rejected"]) expect(canDo("accept", s)).toBe(false);
  });
  it("convert only from accepted", () => {
    expect(canDo("convert", "accepted")).toBe(true);
    for (const s of ["draft", "pending_approval", "approved", "sent", "rejected", "cancelled"]) expect(canDo("convert", s)).toBe(false);
  });
  it("editing only while draft or changes requested", () => {
    expect(canDo("edit", "draft")).toBe(true);
    expect(canDo("edit", "approved")).toBe(false);
  });
  it("imports may only be recorded as sent or accepted", () => {
    expect([...IMPORT_STATUSES]).toEqual(["sent", "accepted"]);
  });
});

describe("proposalContentProblem", () => {
  it("blocks no items", () => expect(proposalContentProblem([], 143000_00)).toMatch(/no line items/));
  it("blocks optional-only items", () => expect(proposalContentProblem([{ is_optional: true }], 100)).toMatch(/no line items/));
  it("blocks a zero total", () => expect(proposalContentProblem([{ is_optional: false }], 0)).toMatch(/₹0/));
  it("allows items with a total", () => expect(proposalContentProblem([{}], 100)).toBeNull());
});
