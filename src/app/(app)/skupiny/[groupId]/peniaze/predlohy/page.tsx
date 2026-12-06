import { notFound } from "next/navigation";
import { CONTRACT_TAGS, ITEM_TAGS } from "@/lib/contract";
import { formatShortDate } from "@/lib/format";
import { getGroupContext } from "@/lib/group";
import { BillingForm, TemplateUpload } from "./forms";

export const metadata = { title: "Predlohy zmlúv" };

export default async function TemplatesPage({ params }: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await params;
  const { supabase, isManager } = await getGroupContext(groupId);
  if (!isManager) notFound();
  const [{ data: group }, { data: templates }] = await Promise.all([
    supabase.from("groups").select("name, billing_name, billing_address, billing_ico, billing_dic, billing_signatory").eq("id", groupId).single(),
    supabase.from("contract_templates").select("id, version, file_name, storage_path, created_at, profiles(full_name)").eq("group_id", groupId).order("version", { ascending: false }),
  ]);
  const paths = (templates ?? []).map((t) => t.storage_path).filter((p): p is string => Boolean(p));
  const { data: urls } = paths.length ? await supabase.storage.from("templates").createSignedUrls(paths, 600, { download: true }) : { data: [] };
  const urlOf = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-col gap-3" aria-label="Predloha zmluvy">
        <h3 className="h2">Predloha zmluvy o umeleckej činnosti</h3>
        <p className="text-sm text-muted">
          Nahraj zmluvu vo Worde (.docx) a na miesta, kam patria údaje, vpíš značky v zložených zátvorkách. Nové zmluvy sa vytvárajú
          z najnovšej verzie; staré si pamätajú, z ktorej vznikli.
        </p>
        <TemplateUpload groupId={groupId} />
        {(templates ?? []).length > 0 && (
          <ul className="flex flex-col divide-y divide-[#EFEAE0]" aria-label="Verzie predlohy">
            {(templates ?? []).map((t, i) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold">
                    Verzia {t.version}
                    {i === 0 && <span className="ml-2 rounded-full bg-ziarovka-tint px-2 py-0.5 text-xs text-[#B87414]">aktuálna</span>}
                  </span>
                  <span className="truncate text-xs text-muted">{t.file_name} · {formatShortDate(t.created_at)}{t.profiles?.full_name ? ` · ${t.profiles.full_name}` : ""}</span>
                </span>
                {t.storage_path && urlOf.get(t.storage_path) && <a href={urlOf.get(t.storage_path) ?? undefined} className="btn-ghost min-h-9 px-2 text-sm">Stiahnuť</a>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="card flex flex-col gap-2 text-sm">
        <summary className="cursor-pointer font-semibold">Zoznam značiek</summary>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {Object.entries(CONTRACT_TAGS).filter(([k]) => k !== "polozky").map(([k, v]) => (
            <div key={k} className="contents"><dt><code>{`{${k}}`}</code></dt><dd className="text-muted">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-3 font-semibold">Tabuľka podujatí</p>
        <p className="text-muted">
          Riadok tabuľky (alebo odsek) obklop značkami <code>{"{#polozky}"}</code> a <code>{"{/polozky}"}</code>. Vo vnútri:
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
          {Object.entries(ITEM_TAGS).map(([k, v]) => (
            <div key={k} className="contents"><dt><code>{`{${k}}`}</code></dt><dd className="text-muted">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-2 text-muted">Príklad riadku v tabuľke Wordu: <code>{"{#polozky}{datum}"}</code> | <code>{"{podujatie}"}</code> | <code>{"{miesto}"}</code> | <code>{"{odmena}{/polozky}"}</code></p>
      </details>

      <BillingForm
        groupId={groupId}
        defaults={{
          billing_name: group?.billing_name ?? "",
          billing_address: group?.billing_address ?? "",
          billing_ico: group?.billing_ico ?? "",
          billing_dic: group?.billing_dic ?? "",
          billing_signatory: group?.billing_signatory ?? "",
        }}
        groupName={group?.name ?? ""}
      />
    </div>
  );
}
