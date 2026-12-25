import Link from "next/link";
export default function NotFound() {
  return <div className="mx-auto max-w-xl py-24 text-center"><h1 className="display text-5xl">Nothing is written here</h1><p className="mt-4 text-mute">This page does not exist, or it is not part of your archive.</p><Link href="/" className="btn mt-8">Return to the overview</Link></div>;
}
