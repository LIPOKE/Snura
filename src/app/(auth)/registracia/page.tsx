import Link from "next/link";
import { SignUpForm } from "./form";

export const metadata = { title: "Registrácia" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/" } = await searchParams;
  return (
    <>
      <div>
        <h1 className="h1">Registrácia</h1>
        <p className="mt-2 text-muted">Úlohu v skupine ti pridelí manažér, keď ťa pozve.</p>
      </div>
      <SignUpForm next={next} />
      <Link href={`/prihlasenie${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-sm text-kobalt">
        Už máš účet? Prihlás sa
      </Link>
    </>
  );
}
