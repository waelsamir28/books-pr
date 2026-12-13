/**
 * ALG-BOOKS — Smart pricing engine.
 * Pure functions, shared by server actions, order basket and reports.
 * Money is handled as EGP numbers (rounded at the presentation boundary).
 */

export type ColorMode = "bw" | "color";
export type Sides = "single" | "duplex";
export type BindingType = "small" | "medium" | "large";
export type CoverType = "none" | "plastic" | "cardboard";
export type RoundingMode = "nearest1" | "nearest5" | "step" | "none";

export interface PricingConfig {
  bwSingle: number;
  bwDuplex: number;
  colorSingle: number;
  colorDuplex: number;
  bindingSmall: number;
  bindingMedium: number;
  bindingLarge: number;
  smallMaxSheets: number;
  mediumMaxSheets: number;
  plasticCover: number;
  cardboardCover: number;
  stapling: number;
  finishing: number;
  profitMargin: number;
  bulkThreshold: number;
  bulkDiscountRate: number;
  teacherDiscountRate: number;
  roundingMode: RoundingMode;
  roundingStep: number;
}

export const defaultPricing: PricingConfig = {
  bwSingle: 0.75,
  bwDuplex: 0.6,
  colorSingle: 5,
  colorDuplex: 4.5,
  bindingSmall: 8,
  bindingMedium: 12,
  bindingLarge: 18,
  smallMaxSheets: 40,
  mediumMaxSheets: 80,
  plasticCover: 4,
  cardboardCover: 7,
  stapling: 2,
  finishing: 0,
  profitMargin: 25,
  bulkThreshold: 20,
  bulkDiscountRate: 10,
  teacherDiscountRate: 5,
  roundingMode: "nearest1",
  roundingStep: 1,
};

export interface PrintConfig {
  pages: number;
  sides: Sides;
  colorMode: ColorMode;
  quantity: number;
  bindingType?: BindingType | "auto";
  coverType?: CoverType;
  stapling?: boolean;
  finishing?: number;
  /** Fixed selling price per copy (override). */
  priceOverride?: number | null;
  /** Extra percentage discount applied on the line (special offer). */
  extraDiscountRate?: number;
  /** Teacher-specific discount from the teacher profile (%). */
  teacherDiscountRate?: number;
}

export interface CostBreakdown {
  pages: number;
  sheets: number;
  quantity: number;
  sides: Sides;
  colorMode: ColorMode;
  bindingType: BindingType;
  coverType: CoverType;
  printingUnit: number;
  bindingUnit: number;
  coverUnit: number;
  finishingUnit: number;
  staplingUnit: number;
  unitCost: number;
  marginUnit: number;
  listUnit: number;
  discounts: { label: string; rate: number; amount: number }[];
  discountTotal: number;
  unitPrice: number;
  lineTotal: number;
  materialCost: number;
  profit: number;
  roundingDelta: number;
  priceOverridden: boolean;
}

export function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return fallback;
}

/** Physical paper sheets — never confuse with PDF page count. */
export function physicalSheets(pages: number, sides: Sides): number {
  const safePages = Math.max(0, Math.round(pages));
  return sides === "duplex" ? Math.ceil(safePages / 2) : safePages;
}

export function suggestBinding(sheets: number, config: PricingConfig): BindingType {
  if (sheets <= config.smallMaxSheets) return "small";
  if (sheets <= config.mediumMaxSheets) return "medium";
  return "large";
}

export function bindingPrice(type: BindingType, config: PricingConfig): number {
  if (type === "small") return config.bindingSmall;
  if (type === "medium") return config.bindingMedium;
  return config.bindingLarge;
}

export function roundMoney(value: number, mode: RoundingMode, step: number): number {
  if (!Number.isFinite(value)) return 0;
  const safeStep = step > 0 ? step : 1;
  switch (mode) {
    case "none":
      return Math.round(value * 100) / 100;
    case "nearest1":
      return Math.round(value);
    case "nearest5":
      return Math.round(value / 5) * 5;
    case "step":
      return Math.round(value / safeStep) * safeStep;
    default:
      return Math.round(value);
  }
}

export function calculatePrice(print: PrintConfig, config: PricingConfig): CostBreakdown {
  const quantity = Math.max(1, Math.round(toNumber(print.quantity, 1)));
  const pages = Math.max(0, Math.round(toNumber(print.pages)));
  const sheets = physicalSheets(pages, print.sides);

  const printingRate =
    print.colorMode === "color"
      ? print.sides === "duplex"
        ? config.colorDuplex
        : config.colorSingle
      : print.sides === "duplex"
        ? config.bwDuplex
        : config.bwSingle;

  const printingUnit = sheets * printingRate;
  const autoBinding = suggestBinding(sheets, config);
  const bindingType: BindingType =
    print.bindingType && print.bindingType !== "auto" ? print.bindingType : autoBinding;
  const bindingUnit = bindingPrice(bindingType, config);

  const coverType: CoverType = print.coverType ?? "none";
  const coverUnit =
    coverType === "plastic" ? config.plasticCover : coverType === "cardboard" ? config.cardboardCover : 0;

  const staplingUnit = print.stapling ? config.stapling : 0;
  const finishingUnit = Math.max(0, toNumber(print.finishing, config.finishing));

  const unitCost = printingUnit + bindingUnit + coverUnit + staplingUnit + finishingUnit;
  const marginUnit = unitCost * (config.profitMargin / 100);
  const listUnitRaw = unitCost + marginUnit;

  const overridden = typeof print.priceOverride === "number" && print.priceOverride > 0;
  const listUnit = overridden ? (print.priceOverride as number) : listUnitRaw;

  const discounts: CostBreakdown["discounts"] = [];
  const teacherRate =
    print.teacherDiscountRate === undefined
      ? config.teacherDiscountRate
      : Math.max(0, print.teacherDiscountRate);
  const bulkRate = quantity >= config.bulkThreshold ? config.bulkDiscountRate : 0;
  const extraRate = Math.max(0, toNumber(print.extraDiscountRate, 0));

  const grossBeforeDiscount = roundMoney(
    listUnit * quantity,
    config.roundingMode,
    config.roundingStep,
  );

  if (teacherRate > 0) {
    discounts.push({
      label: "خصم المعلم",
      rate: teacherRate,
      amount: (listUnit * quantity * teacherRate) / 100,
    });
  }
  if (bulkRate > 0) {
    discounts.push({
      label: `خصم كمية (${quantity} نسخة)`,
      rate: bulkRate,
      amount: (listUnit * quantity * bulkRate) / 100,
    });
  }
  if (extraRate > 0) {
    discounts.push({
      label: "عرض خاص",
      rate: extraRate,
      amount: (listUnit * quantity * extraRate) / 100,
    });
  }

  const discountTotal = discounts.reduce((sum, d) => sum + d.amount, 0);
  const netRaw = Math.max(0, listUnit * quantity - discountTotal);
  const lineTotal = roundMoney(netRaw, config.roundingMode, config.roundingStep);
  const roundingDelta = lineTotal - netRaw;
  const unitPrice = roundMoney(lineTotal / quantity, "none", 1);
  const materialCost = roundMoney(unitCost * quantity, "none", 1);

  return {
    pages,
    sheets,
    quantity,
    sides: print.sides,
    colorMode: print.colorMode,
    bindingType,
    coverType,
    printingUnit: roundMoney(printingUnit, "none", 1),
    bindingUnit,
    coverUnit,
    finishingUnit,
    staplingUnit,
    unitCost: roundMoney(unitCost, "none", 1),
    marginUnit: roundMoney(marginUnit, "none", 1),
    listUnit: roundMoney(listUnit, "none", 1),
    discounts: discounts.map((d) => ({ ...d, amount: roundMoney(d.amount, "none", 1) })),
    discountTotal: roundMoney(discountTotal, "none", 1),
    unitPrice,
    lineTotal,
    materialCost,
    profit: roundMoney(lineTotal - materialCost, "none", 1),
    roundingDelta: roundMoney(roundingDelta, "none", 1),
    priceOverridden: overridden || grossBeforeDiscount < 0,
  };
}

export const bindingLabels: Record<BindingType, string> = {
  small: "تجليد صغير",
  medium: "تجليد متوسط",
  large: "تجليد كبير",
};

export const colorModeLabels: Record<ColorMode, string> = {
  bw: "أبيض وأسود",
  color: "ملون",
};

export const sidesLabels: Record<Sides, string> = {
  single: "وجه واحد",
  duplex: "وجهين (دوبلكس)",
};

export const coverLabels: Record<CoverType, string> = {
  none: "بدون غلاف",
  plastic: "غلاف بلاستيك",
  cardboard: "غلاف كرتون",
};

export const roundingLabels: Record<RoundingMode, string> = {
  nearest1: "أقرب 1 جنيه",
  nearest5: "أقرب 5 جنيه",
  step: "خطوة مخصصة",
  none: "بدون تقريب",
};
