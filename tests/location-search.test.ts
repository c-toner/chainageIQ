import { expect, it } from "vitest";
import { parseSearchLocations, searchCamera } from "@/lib/location-search";
it("retains area bounds and provides an appropriate fallback camera", () => {
  const locations = parseSearchLocations({
    features: [
      {
        properties: {
          formatted: "Wallsend, Newcastle",
          lon: 151.67,
          lat: -32.9,
          result_type: "suburb",
        },
        bbox: [151.64, -32.93, 151.7, -32.87],
      },
    ],
  });
  expect(locations[0].bounds).toEqual([151.64, -32.93, 151.7, -32.87]);
  expect(searchCamera(locations[0])).toEqual({
    center: [151.67, -32.9],
    zoom: 14,
  });
});
it("rejects invalid locations and discards invalid bounds", () => {
  expect(
    parseSearchLocations({
      features: [{ properties: { formatted: "bad", lon: 999, lat: 0 } }],
    }),
  ).toEqual([]);
  const locations = parseSearchLocations({
    features: [
      {
        properties: {
          formatted: "London",
          lon: -0.12,
          lat: 51.5,
          result_type: "city",
        },
        bbox: [1, 2, 0, 0],
      },
    ],
  });
  expect(locations[0].bounds).toBeUndefined();
  expect(searchCamera(locations[0]).zoom).toBe(11);
});
