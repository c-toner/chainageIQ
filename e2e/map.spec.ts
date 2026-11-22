import { test, expect, type Page } from "@playwright/test";
// Deterministic network fixtures keep CI independent of a public provider's availability.
// A separate live-browser check verifies actual imagery, colours and roads.
const tile = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAIAAADTED8xAAACwElEQVR4nO3TMQ0AMAzAsKLbPSTjfw5Gj1gygDyZ8y5kzXoBLDIAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANIMQJoBSDMAaQYgzQCkGYA0A5BmANI+9dUPPSU9QWAAAAAASUVORK5CYII=",
  "base64",
);
const tileRoute =
  /https:\/\/(services\.arcgisonline\.com\/.*\/tile\/|tile\.openstreetmap\.org\/)/;
async function ready(page: Page) {
  await expect(page.locator(".map-wrap")).toHaveAttribute(
    "data-map-state",
    "ready",
    { timeout: 15000 },
  );
  await expect(page.locator(".map-chainage").first()).toBeVisible();
}
// Compare map-relative positions: mobile button clicks may scroll the page.
async function endpointPosition(page: Page) {
  const marker = await page.locator(".map-chainage").first().boundingBox();
  const map = await page.locator(".map-wrap").boundingBox();
  return { x: marker!.x - map!.x, y: marker!.y - map!.y };
}
test("satellite loads by default and street switching retains camera and overlays", async ({
  page,
}) => {
  await page.route(tileRoute, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: tile,
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.goto("/demo");
  await ready(page);
  await expect(
    page.getByRole("button", { name: "Satellite", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const before = await endpointPosition(page);
  await page.getByRole("button", { name: "Street", exact: true }).click();
  await ready(page);
  const after = await endpointPosition(page);
  expect(Math.abs(before!.x - after!.x)).toBeLessThan(2);
  expect(Math.abs(before!.y - after!.y)).toBeLessThan(2);
  await expect(
    page.getByRole("button", { name: "Street", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Satellite", exact: true }).click();
  await ready(page);
  await expect(page.locator(".map-chainage")).toHaveCount(2);
  await expect(
    page.getByRole("link", { name: "Esri World Imagery", exact: true }),
  ).toBeVisible();
});
test("tile failures are visible and retry recovers without losing overlays", async ({
  page,
}) => {
  await page.route(tileRoute, (route) => route.abort("failed"));
  await page.goto("/demo");
  await expect(page.locator(".map-error")).toBeVisible({ timeout: 15000 });
  await expect(page.locator(".map-wrap")).toHaveAttribute(
    "data-map-state",
    "error",
  );
  await page.unroute(tileRoute);
  await page.route(tileRoute, (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: tile,
      headers: { "access-control-allow-origin": "*" },
    }),
  );
  await page.getByRole("button", { name: "Retry map" }).click();
  await ready(page);
  await expect(page.locator(".map-error")).toHaveCount(0);
});

test("map search fits a selected area and Fit project restores the corridor", async ({
  page,
}) => {
  await page.route(tileRoute, (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: tile }),
  );
  await page.route("https://api.geoapify.com/**", (route) =>
    route.fulfill({
      json: {
        features: [
          {
            properties: {
              formatted: "Wallsend, Newcastle, NSW, Australia",
              lon: 151.67,
              lat: -32.9,
              result_type: "suburb",
            },
            bbox: [151.64, -32.93, 151.7, -32.87],
          },
        ],
      },
    }),
  );
  await page.goto("/demo");
  await ready(page);
  const before = await endpointPosition(page);
  await page.getByRole("combobox", { name: "Search map" }).fill("Wallsend");
  await page
    .getByRole("option", { name: "Wallsend, Newcastle, NSW, Australia" })
    .click();
  await expect
    .poll(async () => Math.abs((await endpointPosition(page)).x - before.x))
    .toBeGreaterThan(100);
  await page.getByRole("button", { name: "Fit project", exact: true }).click();
  await expect
    .poll(async () => Math.abs((await endpointPosition(page)).x - before.x))
    .toBeLessThan(2);
});
