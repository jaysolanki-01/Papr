import { format, parseISO } from "date-fns";

export function getFinancialYear(date: Date): string {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();

  if (month >= 4) {
    const y1 = year % 100;
    const y2 = (year + 1) % 100;
    return `${String(y1).padStart(2, "0")}-${String(y2).padStart(2, "0")}`;
  }

  const y1 = (year - 1) % 100;
  const y2 = year % 100;
  return `${String(y1).padStart(2, "0")}-${String(y2).padStart(2, "0")}`;
}

export function formatDate(dateStr: string): string {
  return format(parseISO(dateStr), "dd MMM yyyy");
}

export function formatDateLong(dateStr: string): string {
  return format(parseISO(dateStr), "dd MMMM yyyy");
}

export function formatDateShort(dateStr: string): string {
  return format(parseISO(dateStr), "dd/MM/yyyy");
}

export function isOverdue(dueDateStr: string): boolean {
  return new Date(dueDateStr) < new Date();
}
