import { ActivityForm } from "../activity-form";

export const metadata = { title: "Nová aktivita" };

export default async function NewActivity({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await searchParams;
  const date = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
  return (
    <div className="flex flex-col gap-4">
      <h1 className="h1 px-1">Nová aktivita</h1>
      <ActivityForm id={null} defaults={{ title: "", starts_at: `${date}T10:00`, ends_at: `${date}T12:00`, note: "" }} />
    </div>
  );
}
