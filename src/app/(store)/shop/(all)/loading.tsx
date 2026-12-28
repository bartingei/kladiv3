export default function Loading() {
  return (
    <div className="wrap py-8" role="status" aria-label="Loading">
      <div className="h-12 w-64 bg-line" />
      <div className="mt-8 grid grid-cols-2 gap-5 md:grid-cols-3 lg:ml-[17.5rem] xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i}><div className="aspect-[4/5] bg-white" /><div className="mt-2 h-5 w-3/4 bg-line" /></div>)}</div>
    </div>
  );
}
