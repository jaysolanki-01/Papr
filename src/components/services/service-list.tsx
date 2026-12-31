"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Pencil,
  MoreHorizontal,
  Power,
  PowerOff,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toggleServiceActive } from "@/app/actions/services";
import { formatCurrency } from "@/lib/calculations/money";
import { SERVICE_CATEGORIES } from "@/lib/utils/constants";
import type { Service } from "@/types";

interface ServiceListProps {
  services: Service[];
  canManage: boolean;
}

export function ServiceList({ services, canManage }: ServiceListProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [showInactive, setShowInactive] = useState(false);
  const [pending, startTransition] = useTransition();

  const filtered = services.filter((s) => {
    if (!showInactive && !s.is_active) return false;
    if (showInactive && s.is_active) return false;

    if (categoryFilter !== "all" && s.category !== categoryFilter) return false;

    if (search) {
      const term = search.toLowerCase();
      return (
        s.name.toLowerCase().includes(term) ||
        (s.description?.toLowerCase().includes(term) ?? false) ||
        (s.hsn_sac?.includes(term) ?? false)
      );
    }

    return true;
  });

  function handleToggleActive(id: string, activate: boolean) {
    startTransition(async () => {
      await toggleServiceActive(id, activate);
      router.refresh();
    });
  }

  const usedCategories = [
    ...new Set(services.map((s) => s.category).filter(Boolean)),
  ] as string[];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search services..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="flex h-8 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-input/30"
          >
            <option value="all">All categories</option>
            {usedCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <Button
            variant={showInactive ? "default" : "outline"}
            size="sm"
            onClick={() => setShowInactive(!showInactive)}
          >
            {showInactive ? "Inactive" : "Active"}
          </Button>
          {canManage && (
            <Button size="sm" render={<Link href="/services/new" />}>
              <Plus className="mr-1 h-4 w-4" />
              New Service
            </Button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            {search || categoryFilter !== "all" ? (
              <p>No services match your filters.</p>
            ) : showInactive ? (
              <p>No inactive services.</p>
            ) : (
              <>
                <p>No services yet.</p>
                {canManage && (
                  <Button
                    variant="outline"
                    size="sm"
                    render={<Link href="/services/new" />}
                  >
                    Add your first service
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Mobile cards (phones) */}
          <div className="sm:hidden space-y-2">
            {filtered.map((service) => (
              <Card key={service.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug">{service.name}</p>
                      {service.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                          {service.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {service.category && (
                          <Badge variant="secondary" className="text-xs">
                            {service.category}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground capitalize">
                          Per {service.billing_unit}
                        </span>
                        {service.default_tax_percent != null && (
                          <span className="text-xs text-muted-foreground">
                            {service.default_tax_percent}% tax
                          </span>
                        )}
                        {service.hsn_sac && (
                          <span className="text-xs text-muted-foreground">
                            HSN/SAC: {service.hsn_sac}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <p className="text-sm font-medium">
                        {service.default_rate_paise != null
                          ? formatCurrency(service.default_rate_paise)
                          : "—"}
                      </p>
                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem render={<Link href={`/services/${service.id}/edit`} />}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleToggleActive(service.id, !service.is_active)}
                              disabled={pending}
                            >
                              {service.is_active ? (
                                <><PowerOff className="mr-2 h-4 w-4" />Deactivate</>
                              ) : (
                                <><Power className="mr-2 h-4 w-4" />Activate</>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Desktop table (sm+) */}
          <Card className="hidden sm:block overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead className="w-32">Category</TableHead>
                  <TableHead className="hidden md:table-cell w-28">Billing</TableHead>
                  <TableHead className="text-right w-32">Default Rate</TableHead>
                  <TableHead className="hidden lg:table-cell text-right w-16">Tax</TableHead>
                  {canManage && (
                    <TableHead className="w-10">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell className="min-w-0">
                      <div className="min-w-0">
                        <p className="text-sm font-medium leading-snug">{service.name}</p>
                        {service.description && (
                          <p className="truncate text-xs text-muted-foreground max-w-xs">
                            {service.description}
                          </p>
                        )}
                        {service.hsn_sac && (
                          <span className="text-xs text-muted-foreground">
                            HSN/SAC: {service.hsn_sac}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {service.category ? (
                        <Badge variant="secondary" className="text-xs whitespace-nowrap">
                          {service.category}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-sm capitalize whitespace-nowrap">
                      Per {service.billing_unit}
                    </TableCell>
                    <TableCell className="text-right text-sm whitespace-nowrap">
                      {service.default_rate_paise != null
                        ? formatCurrency(service.default_rate_paise)
                        : "—"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-right text-sm">
                      {service.default_tax_percent != null
                        ? `${service.default_tax_percent}%`
                        : "—"}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem render={<Link href={`/services/${service.id}/edit`} />}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleToggleActive(service.id, !service.is_active)}
                              disabled={pending}
                            >
                              {service.is_active ? (
                                <><PowerOff className="mr-2 h-4 w-4" />Deactivate</>
                              ) : (
                                <><Power className="mr-2 h-4 w-4" />Activate</>
                              )}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <p className="text-xs text-muted-foreground">
        {filtered.length} service{filtered.length !== 1 ? "s" : ""}
        {showInactive ? " (inactive)" : ""}
      </p>
    </div>
  );
}
