import type { StyleSpecification } from "maplibre-gl";
export type BasemapMode = "street" | "satellite";
const satelliteAttribution =
  'Source: <a href="https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9" target="_blank" rel="noopener">Esri World Imagery</a>, Vantor, Earthstar Geographics, and the GIS User Community';
const streetAttribution =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map issue</a>';
export function resolveBasemap(
  mode: BasemapMode,
  custom?: string,
): { style: string | StyleSpecification; provider: string } {
  if (custom?.trim())
    return { style: custom.trim(), provider: "Project map provider" };
  const satellite = mode === "satellite";
  return {
    provider: satellite ? "Esri World Imagery" : "OpenStreetMap",
    style: {
      version: 8,
      sources: {
        basemap: {
          type: "raster",
          tiles: [
            satellite
              ? "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              : "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
          minzoom: 0,
          maxzoom: 19,
          attribution: satellite ? satelliteAttribution : streetAttribution,
        },
      },
      layers: [
        {
          id: "background",
          type: "background",
          paint: { "background-color": "#e7eeea" },
        },
        {
          id: "basemap",
          type: "raster",
          source: "basemap",
          paint: { "raster-fade-duration": 200 },
        },
      ],
    },
  };
}
