import Link from "next/link";

export default function NotFound() {
  return <div className="wrap max-w-xl py-24 text-center"><h1 className="text-gold-dark">We cannot find that page</h1><p className="my-4">The piece may be gone, or the address may have a typing mistake.</p><Link className="btn btn-buy" href="/#items">See what is in the shop</Link></div>;
}
