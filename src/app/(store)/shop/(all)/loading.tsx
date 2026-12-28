export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="hero hero-shop min-h-[50dvh]" />
      <div className="mx-auto mt-40 grid max-w-[87.5rem] grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-6 p-5">{Array.from({ length: 8 }, (_, i) => <div key={i} className="card"><div className="m-3 aspect-square bg-ground" /><div className="m-4 h-24 bg-ground" /></div>)}</div>
    </div>
  );
}
