import type { Database } from "./database.types";

type Enums = Database["public"]["Enums"];

export const CONTRACT_LABEL: Record<Enums["contract_status"], string> = {
  nepodpisana: "Nepodpísaná",
  odoslana: "Odoslaná na podpis",
  podpisana: "Podpísaná",
};

export const EXPENSE_CATEGORY_LABEL: Record<Enums["expense_category"], string> = {
  ubytovanie: "Ubytovanie",
  stravne: "Stravné",
  doprava: "Doprava",
  technika: "Technika",
  propagacia: "Propagácia",
  kancelaria: "Kancelárske potreby",
  ine: "Iné",
};

export const yesNo = (v: boolean | null | undefined, yes = "Áno", no = "Nie") => (v == null ? "—" : v ? yes : no);
