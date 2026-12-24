import { describe, expect, it } from "vitest";
import { eventGroup } from "./admin-events";

describe("eventGroup", () => {
  it("files every event type under one feed filter", () => {
    expect(eventGroup("content.created")).toBe("content");
    expect(eventGroup("content.purged")).toBe("content");
    expect(eventGroup("appointment.confirmed")).toBe("bookings");
    expect(eventGroup("message.status")).toBe("bookings");
    expect(eventGroup("data.reseeded")).toBe("data");
    expect(eventGroup("something.new")).toBe("content");
  });
});
