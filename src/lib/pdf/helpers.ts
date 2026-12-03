export function fmtCurrency(paise: number): string {
  const rupees = paise / 100;
  const parts = rupees.toFixed(2).split(".");
  const intPart = parts[0];
  const decPart = parts[1];

  // Indian number grouping: last 3, then groups of 2
  let formatted = "";
  const len = intPart.length;
  if (len <= 3) {
    formatted = intPart;
  } else {
    formatted = intPart.slice(len - 3);
    let remaining = intPart.slice(0, len - 3);
    while (remaining.length > 2) {
      formatted = remaining.slice(remaining.length - 2) + "," + formatted;
      remaining = remaining.slice(0, remaining.length - 2);
    }
    if (remaining.length > 0) {
      formatted = remaining + "," + formatted;
    }
  }

  return "Rs. " + formatted + "." + decPart;
}

export function fmtDate(dateStr: string): string {
  const d = new Date(dateStr);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  const day = String(d.getDate()).padStart(2, "0");
  return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
