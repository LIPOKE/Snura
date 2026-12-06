export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="h1">Si offline</h1>
      <p className="text-muted">Šnúra potrebuje pripojenie na internet. Skús to znova, keď budeš online.</p>
    </main>
  );
}
