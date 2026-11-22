import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import AddressAutocomplete from "@/components/address-autocomplete";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const address = "11 Motto Lane, Heatherbrae NSW, Australia";
async function advance() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400);
  });
}
function setup() {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_GEOAPIFY_API_KEY", "test-key");
  const fetcher = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ results: [{ formatted: address }] }),
  });
  vi.stubGlobal("fetch", fetcher);
  const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
  render(
    <form onSubmit={submit}>
      <AddressAutocomplete />
      <button>Save</button>
    </form>,
  );
  return { fetcher, submit, input: screen.getByRole("combobox") };
}
describe("project address autocomplete", () => {
  it("debounces typing, searches worldwide and selects with keyboard without submitting", async () => {
    const { input, fetcher, submit } = setup();
    fireEvent.change(input, { target: { value: "11" } });
    await advance();
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "11 mot" } });
    fireEvent.change(input, { target: { value: "11 mott" } });
    await advance();
    expect(fetcher).toHaveBeenCalledTimes(1);
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.searchParams.get("text")).toBe("11 mott");
    expect(url.searchParams.has("filter")).toBe(false);
    expect(screen.getByRole("option")).toHaveTextContent(address);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(input).toHaveValue(address);
    expect(submit).not.toHaveBeenCalled();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(new FormData(input.closest("form")!).get("location")).toBe(address);
  });
  it("allows pointer selection and editing the selected address", async () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "11 mott" } });
    await advance();
    fireEvent.click(screen.getByRole("option"));
    expect(input).toHaveValue(address);
    fireEvent.change(input, { target: { value: "Remote work site" } });
    expect(input).toHaveValue("Remote work site");
  });
  it("ignores stale responses from a previous query", async () => {
    const { input, fetcher } = setup();
    let resolveOld!: (value: unknown) => void;
    fetcher.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    );
    fireEvent.change(input, { target: { value: "Old address" } });
    await advance();
    fireEvent.change(input, { target: { value: "11 mott" } });
    await advance();
    await act(async () => {
      resolveOld({
        ok: true,
        json: async () => ({ results: [{ formatted: "Old result" }] }),
      });
    });
    expect(screen.getByRole("option")).toHaveTextContent(address);
  });
  it("preserves manual entry when the provider fails", async () => {
    const { input, fetcher } = setup();
    fetcher.mockResolvedValue({ ok: false });
    fireEvent.change(input, { target: { value: "Remote site" } });
    await advance();
    expect(screen.getByRole("status")).toHaveTextContent("unavailable");
    expect(input).toHaveValue("Remote site");
  });
  it("works manually without a configured API key", () => {
    vi.stubEnv("NEXT_PUBLIC_GEOAPIFY_API_KEY", "");
    render(<AddressAutocomplete />);
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: address },
    });
    expect(screen.getByRole("combobox")).toHaveValue(address);
    expect(screen.getByText(/not enabled yet/)).toBeVisible();
  });
});

it("passes a selected map suggestion with coordinates and area bounds", async () => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_GEOAPIFY_API_KEY", "test-key");
  const onLocate = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({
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
        }),
      }),
  );
  render(<AddressAutocomplete onLocate={onLocate} />);
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "Wallsend" },
  });
  await advance();
  fireEvent.click(screen.getByRole("option"));
  expect(onLocate).toHaveBeenCalledWith(
    expect.objectContaining({
      lon: 151.67,
      lat: -32.9,
      bounds: [151.64, -32.93, 151.7, -32.87],
    }),
  );
});
