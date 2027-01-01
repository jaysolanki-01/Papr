"use client";

import { useState } from "react";
import { FileText, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ProposalPdfPreview({ proposalId }: { proposalId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <CardHeader
        className="cursor-pointer select-none"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-base">PDF Preview</CardTitle>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7" tabIndex={-1}>
            {open ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>
      {open && (
        <CardContent className="p-0">
          <iframe
            src={`/api/proposals/${proposalId}/pdf`}
            className="w-full rounded-b-lg border-t"
            style={{ height: "900px" }}
            title="Proposal PDF Preview"
          />
        </CardContent>
      )}
    </Card>
  );
}
