"use client";
import { useEffect, useId, useRef, useState } from "react";

import {
  parseSearchLocations,
  type SearchLocation,
} from "@/lib/location-search";

export default function AddressAutocomplete({
  onLocate,
}: {
  onLocate?: (location: SearchLocation) => void;
}) {
  const id = useId();
  const places = useRef<SearchLocation[]>([]);
  const key = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY?.trim();
  const [value, setValue] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState("");
  const request = useRef<AbortController | null>(null);
  const revision = useRef(0);

  useEffect(() => {
    if (!key || value.trim().length < 3 || value === selected || !open) return;
    const controller = new AbortController();
    request.current = controller;
    const version = revision.current;
    const timer = setTimeout(async () => {
      setStatus("Searching addresses…");
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const params = new URLSearchParams({
          text: value.trim(),
          format: onLocate ? "geojson" : "json",
          limit: "5",
          lang: "en",
          bias: "countrycode:au",
          apiKey: key,
        });
        const response = await fetch(
          `https://api.geoapify.com/v1/geocode/autocomplete?${params}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Address search unavailable");
        const data = await response.json();
        if (version !== revision.current) return;
        if (onLocate) {
          places.current = parseSearchLocations(data);
          const labels = places.current.map((place) => place.label);
          setSuggestions(labels);
          setStatus(
            labels.length
              ? `${labels.length} suggestions available.`
              : "No matches. Try adding a suburb, city or country.",
          );
          return;
        }
        if (!Array.isArray(data.results)) throw new Error("Invalid response");
        const addresses = [
          ...new Set<string>(
            data.results
              .map((item: { formatted?: unknown }) => item?.formatted)
              .filter(
                (address: unknown): address is string =>
                  typeof address === "string" && address.length > 0,
              ),
          ),
        ].slice(0, 5);
        setSuggestions(addresses);
        setStatus(
          addresses.length
            ? `${addresses.length} suggestions available.`
            : "No matches. Add a suburb or enter the location manually.",
        );
      } catch {
        if (version === revision.current)
          setStatus(
            onLocate
              ? "Location search is unavailable. Try again or pan the map manually."
              : "Address suggestions are unavailable. You can still enter the location manually.",
          );
      } finally {
        clearTimeout(timeout);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, value, selected, open, onLocate]);

  function dismiss() {
    revision.current++;
    request.current?.abort();
    setOpen(false);
    setActive(-1);
    setSuggestions([]);
    setStatus("");
  }
  function choose(address: string) {
    const place = places.current.find((item) => item.label === address);
    if (place) onLocate?.(place);
    setValue(address);
    setSelected(address);
    dismiss();
  }
  const expanded = open && suggestions.length > 0;
  return (
    <div
      className="address-autocomplete"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          dismiss();
      }}
    >
      <label htmlFor={id}>{onLocate ? "Search map" : "Location"}</label>
      <input
        id={id}
        name={onLocate ? undefined : "location"}
        value={value}
        maxLength={500}
        placeholder={
          onLocate
            ? "Search a suburb, city or address…"
            : "Start typing an address, suburb or location"
        }
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={`${id}-list`}
        aria-activedescendant={
          expanded && active >= 0 ? `${id}-option-${active}` : undefined
        }
        aria-describedby={`${id}-help`}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          revision.current++;
          request.current?.abort();
          setValue(event.target.value);
          setSelected("");
          setSuggestions([]);
          setActive(-1);
          setStatus("");
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            dismiss();
          }
          if (!expanded) return;
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) =>
              event.key === "ArrowDown"
                ? (index + 1) % suggestions.length
                : index <= 0
                  ? suggestions.length - 1
                  : index - 1,
            );
          }
          if (event.key === "Enter") {
            event.preventDefault();
            if (active >= 0) choose(suggestions[active]);
          }
        }}
      />
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label="Address suggestions"
        hidden={!expanded}
      >
        {suggestions.map((address, index) => (
          <li
            id={`${id}-option-${index}`}
            key={`${address}-${index}`}
            role="option"
            aria-selected={index === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(address)}
          >
            {address}
          </li>
        ))}
      </ul>
      <small id={`${id}-help`}>
        {onLocate
          ? key
            ? "Select a suggestion to move the map."
            : "Location search is not enabled yet. You can still pan and zoom."
          : key
            ? "Search worldwide, or enter a location manually."
            : "Enter an address or location manually. Address suggestions are not enabled yet."}
      </small>
      <small role={onLocate ? undefined : "status"} aria-live="polite">
        {status}
      </small>
      {key && (
        <small className="address-attribution">
          Powered by{" "}
          <a
            href="https://www.geoapify.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Geoapify
          </a>{" "}
          ·{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
          >
            © OpenStreetMap contributors
          </a>
        </small>
      )}
    </div>
  );
}
