/** Maths for fitting a photo in a square frame: which part of the picture shows for a given zoom and position. */
export type Size = { width: number; height: number };
export type Point = { x: number; y: number };

/** Side of the visible square, in picture pixels. Zoom 1 shows as much as fits. */
export const visibleSide = (picture: Size, zoom: number) => Math.min(picture.width, picture.height) / zoom;

/** Keeps the frame inside the picture, so no empty edge ever shows. */
export function clampCentre(centre: Point, picture: Size, zoom: number): Point {
  const half = visibleSide(picture, zoom) / 2;
  const clamp = (v: number, length: number) => Math.min(Math.max(v, half), length - half);
  return { x: clamp(centre.x, picture.width), y: clamp(centre.y, picture.height) };
}
