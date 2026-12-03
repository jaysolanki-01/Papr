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

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven",
  "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen",
  "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = [
  "", "", "Twenty", "Thirty", "Forty", "Fifty",
  "Sixty", "Seventy", "Eighty", "Ninety",
];

function toWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");

  const parts: string[] = [];
  let r = n;

  if (r >= 10000000) { parts.push(toWords(Math.floor(r / 10000000)) + " Crore"); r %= 10000000; }
  if (r >= 100000) { parts.push(toWords(Math.floor(r / 100000)) + " Lakh"); r %= 100000; }
  if (r >= 1000) { parts.push(toWords(Math.floor(r / 1000)) + " Thousand"); r %= 1000; }
  if (r >= 100) { parts.push(toWords(Math.floor(r / 100)) + " Hundred"); r %= 100; }
  if (r > 0) {
    parts.push(r < 20 ? ONES[r] : TENS[Math.floor(r / 10)] + (r % 10 ? " " + ONES[r % 10] : ""));
  }

  return parts.join(" ");
}

export function numberToWords(paise: number): string {
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const p = abs % 100;
  if (rupees === 0 && p === 0) return "Zero Only";
  let result = "";
  if (rupees > 0) result = toWords(rupees) + " Rupees";
  if (p > 0) result += (result ? " and " : "") + toWords(p) + " Paise";
  return result + " Only";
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
