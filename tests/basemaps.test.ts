import { describe, it, expect } from "vitest";
import { resolveBasemap } from "@/lib/basemaps";
describe("basemap selection", () => {
  it.each(["satellite", "street"] as const)(
    "provides attributed raster tiles without credentials: %s",
    (mode) => {
      const map = resolveBasemap(mode);
      expect(map.provider).toBe(
        mode === "satellite" ? "Esri World Imagery" : "OpenStreetMap",
      );
      if (typeof map.style === "string")
        throw new Error("Expected raster configuration");
      const source = map.style.sources.basemap;
      expect(source.type).toBe("raster");
      if (source.type !== "raster") return;
      expect(source.tiles?.[0]).toContain(
        mode === "satellite" ? "/tile/{z}/{y}/{x}" : "/{z}/{x}/{y}.png",
      );
      expect(source.attribution).toContain(
        mode === "satellite"
          ? "Esri World Imagery"
          : "OpenStreetMap contributors",
      );
      expect(source.bounds).toBeUndefined();
    },
  );
  it("honours explicit provider configuration", () => {
    expect(
      resolveBasemap("satellite", " https://maps.example/style.json ").style,
    ).toBe("https://maps.example/style.json");
    expect(
      resolveBasemap("satellite", "https://maps.example/style.json").provider,
    ).toBe("Project map provider");
  });
  it("handles blank configuration with a real imagery default", () => {
    expect(resolveBasemap("satellite", "  ").provider).toBe(
      "Esri World Imagery",
    );
  });
});
