type Point = { lat: number; lng: number };

/** Straight-line distance in km (haversine). Enough to pick the nearest city or area. */
export function km(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export const nearest = <T extends Point>(points: T[], to: Point): T =>
  points.reduce((best, p) => (km(p, to) < km(best, to) ? p : best));
