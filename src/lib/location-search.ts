export type SearchLocation = {
  label: string;
  lon: number;
  lat: number;
  bounds?: [number, number, number, number];
  type?: string;
};
export function parseSearchLocations(data: {
  features?: unknown;
}): SearchLocation[] {
  if (!Array.isArray(data.features)) throw new Error("Invalid search response");
  return data.features
    .flatMap((feature) => {
      const p = feature?.properties;
      if (
        typeof p?.formatted !== "string" ||
        !Number.isFinite(p.lon) ||
        !Number.isFinite(p.lat) ||
        Math.abs(p.lon) > 180 ||
        Math.abs(p.lat) > 85.051129
      )
        return [];
      const b = feature.bbox;
      const bounds =
        Array.isArray(b) &&
        b.length === 4 &&
        b.every(Number.isFinite) &&
        b[0] >= -180 &&
        b[2] <= 180 &&
        b[1] >= -85.051129 &&
        b[3] <= 85.051129 &&
        b[0] < b[2] &&
        b[1] < b[3]
          ? (b as SearchLocation["bounds"])
          : undefined;
      return [
        {
          label: p.formatted,
          lon: p.lon,
          lat: p.lat,
          bounds,
          type: p.result_type,
        },
      ];
    })
    .slice(0, 5);
}
export function searchCamera(location: SearchLocation) {
  const zooms: Record<string, number> = {
    country: 4,
    state: 6,
    county: 9,
    city: 11,
    district: 12,
    suburb: 14,
    postcode: 13,
    street: 16,
    building: 17,
    amenity: 17,
  };
  return {
    center: [location.lon, location.lat] as [number, number],
    zoom: zooms[location.type ?? ""] ?? 14,
  };
}
