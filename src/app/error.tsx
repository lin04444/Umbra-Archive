"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="mx-auto max-w-xl py-24 text-center"><h1 className="display text-5xl">The page could not be loaded</h1><p className="mt-4 text-mute">The server ran into a problem. Your data is not affected.</p><button className="btn btn-main mt-8" onClick={reset}>Try again</button></div>;
}
