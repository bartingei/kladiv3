"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap max-w-xl py-24 text-center"><h1 className="text-gold-dark">Something went wrong</h1><p className="my-4">It is our fault, not yours. Your cart is safe.</p><button className="btn btn-buy" onClick={reset}>Try again</button></div>;
}
