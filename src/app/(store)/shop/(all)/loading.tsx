export default function Loading() {
  return (
    <div role="status" aria-label="Loading">
      <div className="wrap flex h-24 items-start pt-6"><div className="h-5 w-40 bg-tile" /></div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="pb-16"><div className="aspect-[3/4] bg-tile" /></div>)}</div>
    </div>
  );
}
