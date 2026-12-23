import { describe, expect, it } from "vitest";
import { clampCentre, visibleSide } from "./crop";

const tall = { width: 600, height: 1000 };

describe("photo crop", () => {
  it("shows the full width of a tall photo at zoom 1, and half of it at zoom 2", () => {
    expect(visibleSide(tall, 1)).toBe(600);
    expect(visibleSide(tall, 2)).toBe(300);
  });

  it("never moves the frame past the edge of the photo", () => {
    expect(clampCentre({ x: 0, y: 0 }, tall, 1)).toEqual({ x: 300, y: 300 });
    expect(clampCentre({ x: 9999, y: 9999 }, tall, 2)).toEqual({ x: 450, y: 850 });
    expect(clampCentre({ x: 310, y: 500 }, tall, 2)).toEqual({ x: 310, y: 500 });
  });
});
