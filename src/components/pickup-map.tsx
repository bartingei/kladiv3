"use client";

import "leaflet/dist/leaflet.css";
import type { CircleMarker, Map } from "leaflet";
import { useEffect, useRef, useState } from "react";
import { counties } from "@/config/places";
import { CloseIcon, LocateIcon, MapIcon, PinIcon } from "./icons";

const start = "Nairobi";

/** A working map of Kenya. There are no stations on it, because there are none yet, and it says so. */
export function PickupMap({ onUseDoor }: { onUseDoor: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<Map>(null);
  const spot = useRef<CircleMarker>(null);
  const [county, setCounty] = useState(start);
  const [town, setTown] = useState(counties[start][0].name);
  const [problem, setProblem] = useState("");
  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  function show(at: [number, number], zoom: number) {
    spot.current?.setLatLng(at);
    map.current?.setView(at, zoom);
  }
  async function open() {
    dialog.current?.showModal();
    if (map.current || !box.current) return;
    try {
      // The map code is only fetched when someone opens it.
      const { default: L } = await import("leaflet");
      if (map.current || !box.current) return;
      const at = counties[county][0].at;
      map.current = L.map(box.current).setView(at, 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map.current);
      spot.current = L.circleMarker(at, { radius: 11, color: "#ffffff", weight: 3, fillColor: "#855800", fillOpacity: 1 }).addTo(map.current);
      map.current.on("locationfound", (e) => { setProblem(""); show([e.latlng.lat, e.latlng.lng], 14); });
      map.current.on("locationerror", () => setProblem("We could not find where you are. Choose your county and town instead."));
    } catch { setProblem("The map did not load. Check your connection and open it again."); }
  }
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="btn btn-line" onClick={open}><MapIcon /> See the map</button>
      <dialog ref={dialog} aria-labelledby="map-title" onClick={(e) => { if (e.target === e.currentTarget) close(); }} className="m-auto w-[min(60rem,calc(100vw-1.5rem))] rounded-lg bg-ground p-0 text-left text-ink shadow-float backdrop:bg-ink/60">
        <div className="p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-4"><h2 id="map-title" className="text-xl">Pickup stations near you</h2><button type="button" onClick={close} aria-label="Close" className="-mr-2 grid size-11 shrink-0 place-items-center"><CloseIcon size={18} /></button></div>
          <div className="grid gap-4 md:grid-cols-[17rem_1fr]">
            <div className="grid content-start gap-3">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                <label className="label mb-0!">County<select className="field mt-1" value={county} onChange={(e) => { const first = counties[e.target.value][0]; setCounty(e.target.value); setTown(first.name); show(first.at, 11); }}>{Object.keys(counties).map((c) => <option key={c}>{c}</option>)}</select></label>
                <label className="label mb-0!">Town<select className="field mt-1" value={town} onChange={(e) => { setTown(e.target.value); show(counties[county].find((p) => p.name === e.target.value)!.at, 14); }}>{counties[county].map((p) => <option key={p.name}>{p.name}</option>)}</select></label>
              </div>
              <div className="pressed rounded-md p-4" aria-live="polite">
                <p className="flex items-center gap-2 font-bold"><PinIcon className="text-gold-dark" /> Coming soon</p>
                <p className="mt-1 text-sm">There is no pickup station in {town} yet. We are working on it. For now we deliver to you.</p>
              </div>
              {problem ? <p role="alert" className="text-sm text-red">{problem}</p> : null}
            </div>
            <div className="relative isolate">
              <div ref={box} className="h-[min(26rem,45dvh)] overflow-hidden rounded-md bg-line" />
              <button type="button" aria-label="Show where I am" title="Show where I am" onClick={() => map.current?.locate()} className="absolute bottom-7 right-3 z-[1000] grid size-11 place-items-center rounded-full bg-white shadow-float hover:text-gold-dark"><LocateIcon size={18} /></button>
            </div>
          </div>
          <button type="button" className="btn btn-buy mt-4 w-full" onClick={() => { close(); onUseDoor(); }}>Use door delivery instead</button>
        </div>
      </dialog>
    </>
  );
}
