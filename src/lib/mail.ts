/** Znenie e-mailov k dokumentom. Zatiaľ ich manažér posiela ručne z „Na odoslanie“. */
export type MailInput = {
  firstName: string;
  groupName: string;
  documentType: "zmluva" | "podklad_faktura";
  periodLabel: string; // „október 2026“ alebo „podujatie Stand-up Nitra (12. 10. 2026)“
  total: string;
  managerName: string;
};

export function composeMail(m: MailInput): { subject: string; body: string } {
  const what = m.documentType === "zmluva" ? "zmluvu o umeleckej činnosti" : "podklad k faktúre";
  const subject = `${m.groupName}: ${m.documentType === "zmluva" ? "zmluva" : "podklad k faktúre"} – ${m.periodLabel}`;
  const action =
    m.documentType === "zmluva"
      ? "Prosím, skontroluj ju, podpíš a pošli mi ju späť."
      : "Prosím, vystav podľa neho faktúru a pošli mi ju.";
  const body = [
    `Ahoj ${m.firstName},`,
    "",
    `v prílohe ti posielam ${what} za ${m.periodLabel}.`,
    `Suma spolu: ${m.total}.`,
    "",
    action,
    "",
    "Ďakujem,",
    m.managerName,
    m.groupName,
  ].join("\n");
  return { subject, body };
}

/** Odkaz mailto: s predvyplneným adresátom, predmetom a textom (prílohy treba pripojiť ručne). */
export function mailtoHref(to: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
