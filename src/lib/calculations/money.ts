/**
 * All monetary values are stored and calculated as integer paise.
 * 1 rupee = 100 paise. This avoids floating-point arithmetic errors.
 */

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatCurrency(paise: number): string {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatNumber(paise: number): string {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function calculatePercentage(amount: number, percent: number): number {
  return Math.round((amount * percent) / 100);
}

export function calculateLineItemTotal(
  quantity: number,
  ratePaise: number,
  discountPercent: number
): {
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
} {
  const grossPaise = Math.round(quantity * ratePaise);
  const discountPaise = calculatePercentage(grossPaise, discountPercent);
  const taxablePaise = grossPaise - discountPaise;
  return { grossPaise, discountPaise, taxablePaise };
}

export function calculateTax(
  taxablePaise: number,
  taxPercent: number,
  isInterstate: boolean
): {
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
} {
  if (taxPercent <= 0) {
    return { cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalTaxPaise: 0 };
  }

  if (isInterstate) {
    const igstPaise = calculatePercentage(taxablePaise, taxPercent);
    return { cgstPaise: 0, sgstPaise: 0, igstPaise, totalTaxPaise: igstPaise };
  }

  const halfRate = taxPercent / 2;
  const cgstPaise = calculatePercentage(taxablePaise, halfRate);
  const sgstPaise = calculatePercentage(taxablePaise, halfRate);
  const totalTaxPaise = cgstPaise + sgstPaise;
  return { cgstPaise, sgstPaise, igstPaise: 0, totalTaxPaise };
}
