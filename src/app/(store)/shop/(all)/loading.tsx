import { Photo } from "@/components/photo";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="hero min-h-[50dvh]"><Photo name="shop" first /></div>
      <div className="mx-auto mt-40 grid max-w-[87.5rem] grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-6 p-5">{Array.from({ length: 8 }, (_, i) => <div key={i} className="card"><div className="well m-3" /><div className="pressed m-4 h-24 rounded-md" /></div>)}</div>
    </div>
  );
}
