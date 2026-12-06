/**
 * Výpočty vyúčtovania podujatia – SPEC časť 6. Jediné miesto, kde sa to počíta.
 * Všetko v centoch (celé čísla). Žiadne volania databázy – čisté funkcie.
 */

/** Amortizácia vozidla v centoch za km (SPEC 6.3; sadzbu ešte potvrdí účtovník – SPEC 11). */
export const AMORTIZATION_CENTS_PER_KM = 10;
/** Podiel sa zaokrúhľuje nadol na 50 € (SPEC 6.4). */
export const SHARE_STEP_CENTS = 5000;

export type Cooperation = "najom" | "80_20" | "70_30" | "fixna";
export type TicketSeller = "my" | "oni";

export const COOPERATION_LABEL: Record<Cooperation, string> = {
  najom: "Nájom",
  "80_20": "80/20",
  "70_30": "70/30",
  fixna: "Fixná suma",
};

/** Naše percento – vyššie je vždy naše (SPEC 6.1). */
const OUR_PERCENT: Partial<Record<Cooperation, number>> = { "80_20": 80, "70_30": 70 };

export const isPercentSplit = (c: Cooperation) => c in OUR_PERCENT;

/** Celočíselné delenie so zaokrúhlením na najbližšie (polovica od nuly). */
export function roundDiv(numerator: number, denominator: number): number {
  const sign = Math.sign(numerator) * Math.sign(denominator);
  const n = Math.abs(numerator);
  const d = Math.abs(denominator);
  const r = sign * Math.floor((2 * n + d) / (2 * d));
  return r === 0 ? 0 : r; // bez -0
}

export type TravelInput = {
  userId: string;
  km: number;
  /** l/100 km, s presnosťou na desatinu */
  consumptionL100: number;
  /** cena paliva v centoch za liter */
  fuelPriceCents: number;
};

export type TravelResult = { fuelCents: number; amortizationCents: number; totalCents: number };

/** Cestovné: km × spotreba / 100 × cena paliva + km × 0,10 € (SPEC 6.3). */
export function travelCents(t: Omit<TravelInput, "userId">, ratePerKm = AMORTIZATION_CENTS_PER_KM): TravelResult {
  const km = Math.max(0, Math.round(t.km));
  const consumptionTenths = Math.round(t.consumptionL100 * 10); // 6,5 l → 65
  const fuelCents = roundDiv(km * consumptionTenths * Math.round(t.fuelPriceCents), 1000);
  const amortizationCents = km * ratePerKm;
  return { fuelCents, amortizationCents, totalCents: fuelCents + amortizationCents };
}

export type SettlementInput = {
  cooperation: Cooperation;
  /** nájom (pri `najom`) alebo dohodnutá suma (pri `fixna`) */
  rentOrFixedCents: number;
  ticketSeller: TicketSeller;
  /** spoločný ticketing – platí len pri 80/20 a 70/30 a keď predávame my */
  ticketingShared: boolean;
  revenueCents: number;
  ticketingCents: number;
  adsCents: number;
  musicianFeeCents: number;
  guestFeeCents: number;
  productionFeeCents: number;
  travel: TravelInput[];
  otherExpensesCents: number;
  /** manažér a herci, ktorí na podujatí potvrdili účasť */
  splitUserIds: string[];
  amortizationCentsPerKm?: number;
};

export type Payout = { userId: string; shareCents: number; travelCents: number; payoutCents: number };

export type SettlementResult = {
  /** základ pre percentuálne delenie (alebo celkové príjmy) */
  baseCents: number;
  ourIncomeCents: number;
  /** ticketing ako náš náklad po delení (0 ak predáva partner alebo je spoločný) */
  ticketingCostCents: number;
  /** ticketing odpočítaný pred delením (spoločný) */
  ticketingBeforeSplitCents: number;
  ticketingSharedApplied: boolean;
  travel: (TravelInput & TravelResult)[];
  travelTotalCents: number;
  costsCents: number;
  profitCents: number;
  splitCount: number;
  shareCents: number;
  /** zvyšok do budgetu (pri strate záporný) */
  remainderCents: number;
  payouts: Payout[];
  amortizationCentsPerKm: number;
};

export function computeSettlement(input: SettlementInput): SettlementResult {
  const rate = input.amortizationCentsPerKm ?? AMORTIZATION_CENTS_PER_KM;
  const pct = OUR_PERCENT[input.cooperation];
  const weSell = input.ticketSeller === "my";
  const ticketing = weSell ? input.ticketingCents : 0; // 6.2: predáva partner → nezaujíma nás
  const sharedApplied = weSell && input.ticketingShared && pct !== undefined;

  // 6.1 Náš príjem
  let baseCents = input.revenueCents;
  let ourIncomeCents: number;
  if (pct !== undefined) {
    if (sharedApplied) baseCents = input.revenueCents - ticketing;
    ourIncomeCents = roundDiv(baseCents * pct, 100);
  } else if (input.cooperation === "najom") {
    ourIncomeCents = input.revenueCents - input.rentOrFixedCents;
  } else {
    ourIncomeCents = input.rentOrFixedCents;
  }

  // 6.2 Ticketing ako náš náklad (ak nie je spoločný – ten sa už odpočítal pred delením)
  const ticketingCostCents = sharedApplied ? 0 : ticketing;

  // 6.3 Cestovné
  const travel = input.travel.map((t) => ({ ...t, ...travelCents(t, rate) }));
  const travelTotalCents = travel.reduce((s, t) => s + t.totalCents, 0);

  // 6.4 Zisk a rozdelenie
  const costsCents =
    ticketingCostCents +
    input.adsCents +
    input.musicianFeeCents +
    input.guestFeeCents +
    input.productionFeeCents +
    travelTotalCents +
    input.otherExpensesCents;
  const profitCents = ourIncomeCents - costsCents;

  const splitIds = [...new Set(input.splitUserIds)];
  const splitCount = splitIds.length;
  const shareCents =
    profitCents > 0 && splitCount > 0 ? Math.floor(profitCents / (splitCount * SHARE_STEP_CENTS)) * SHARE_STEP_CENTS : 0;
  const remainderCents = profitCents - shareCents * splitCount;

  // Výplata = podiel + vlastné cestovné (jedna položka v zmluve/faktúre)
  const travelBy = new Map<string, number>();
  for (const t of travel) travelBy.set(t.userId, (travelBy.get(t.userId) ?? 0) + t.totalCents);
  const ids = [...splitIds, ...[...travelBy.keys()].filter((id) => !splitIds.includes(id))];
  const payouts = ids.map((userId) => {
    const share = splitIds.includes(userId) ? shareCents : 0;
    const tr = travelBy.get(userId) ?? 0;
    return { userId, shareCents: share, travelCents: tr, payoutCents: share + tr };
  });

  return {
    baseCents,
    ourIncomeCents,
    ticketingCostCents,
    ticketingBeforeSplitCents: sharedApplied ? ticketing : 0,
    ticketingSharedApplied: sharedApplied,
    travel,
    travelTotalCents,
    costsCents,
    profitCents,
    splitCount,
    shareCents,
    remainderCents,
    payouts,
    amortizationCentsPerKm: rate,
  };
}
