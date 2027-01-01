"use client";

import { useRef, useState, useCallback } from "react";
import EasyCrop from "react-easy-crop";
import type { Area } from "react-easy-crop";
import { ReactCrop, centerCrop } from "react-image-crop";
import type { Crop, PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  updateCompanyDetails,
  updateCompanySettings,
  uploadCompanyLogo,
  deleteCompanyLogo,
  uploadCompanySignature,
  deleteCompanySignature,
  uploadCompanyQr,
  deleteCompanyQr,
} from "@/app/actions/company";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { INDIAN_STATES } from "@/lib/utils/constants";
import type { Company, CompanySettings } from "@/types";
import { Upload, Trash2, ImageIcon, ZoomIn, ZoomOut } from "lucide-react";

// Logo: fixed aspect 10:3 (wide banner), output capped at 800px wide
const LOGO_ASPECT = 10 / 3;
const LOGO_MAX_W = 800;

async function getLogoCroppedBlob(imageSrc: string, croppedArea: Area): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const outW = Math.min(croppedArea.width, LOGO_MAX_W);
      const outH = Math.round(outW / LOGO_ASPECT);
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(
        image,
        croppedArea.x, croppedArea.y, croppedArea.width, croppedArea.height,
        0, 0, outW, outH,
      );
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob failed"));
      }, "image/webp", 0.92);
    };
    image.onerror = reject;
    image.src = imageSrc;
  });
}

// QR: free-form crop, output capped at 800px wide
const QR_MAX_W = 800;

async function getCroppedBlob(img: HTMLImageElement, pixelCrop: PixelCrop): Promise<Blob> {
  const scaleX = img.naturalWidth / img.width;
  const scaleY = img.naturalHeight / img.height;
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, QR_MAX_W / (pixelCrop.width * scaleX));
  canvas.width = Math.round(pixelCrop.width * scaleX * ratio);
  canvas.height = Math.round(pixelCrop.height * scaleY * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(
    img,
    pixelCrop.x * scaleX, pixelCrop.y * scaleY,
    pixelCrop.width * scaleX, pixelCrop.height * scaleY,
    0, 0, canvas.width, canvas.height,
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/webp", 0.92);
  });
}

function StatusMessage({
  success,
  error,
}: {
  success: boolean;
  error: string | null;
}) {
  if (success) {
    return <p className="text-sm text-green-600 dark:text-green-400">Saved successfully.</p>;
  }
  if (error) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  return null;
}

function SignatureUpload({ currentUrl }: { currentUrl: string | null }) {
  const [url, setUrl] = useState<string | null>(currentUrl);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "image/png") {
      setError("Only PNG images are allowed for signatures.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setLoading(true);
    setError(null);
    const fd = new FormData();
    fd.append("signature", file);
    const res = await uploadCompanySignature(fd);
    setLoading(false);
    if (res.success && res.url) {
      setUrl(res.url);
    } else {
      setError(res.error ?? "Upload failed.");
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const res = await deleteCompanySignature();
    setDeleting(false);
    if (res.success) {
      setUrl(null);
    } else {
      setError(res.error ?? "Delete failed.");
    }
  }

  return (
    <div className="space-y-3">
      <Label>Director / Authorized Signatory Signature</Label>
      <p className="text-xs text-muted-foreground">
        PNG only, max 1 MB. Use a transparent background for best results. Appears on invoices and proposals above the signatory name.
      </p>
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-48 items-center justify-center rounded-md border border-dashed border-border bg-muted/30">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Signature" className="max-h-14 max-w-full object-contain p-1" />
          ) : (
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png"
            className="hidden"
            onChange={handleFile}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {loading ? "Uploading…" : url ? "Change Signature" : "Upload Signature"}
          </Button>
          {url && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {deleting ? "Removing…" : "Remove Signature"}
            </Button>
          )}
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function QrUpload({ currentUrl }: { currentUrl: string | null }) {
  const [url, setUrl] = useState<string | null>(currentUrl);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (inputRef.current) inputRef.current.value = "";
    const objectUrl = URL.createObjectURL(file);
    setCrop(undefined);
    setCompletedCrop(undefined);
    setCropSrc(objectUrl);
  }

  function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    const initial = centerCrop(
      { unit: "%", width: 90, height: 90 },
      w, h,
    );
    setCrop(initial);
  }

  async function handleCropApply() {
    if (!imgRef.current || !completedCrop) return;
    setLoading(true);
    setError(null);
    try {
      const blob = await getCroppedBlob(imgRef.current, completedCrop);
      const file = new File([blob], "qr.webp", { type: "image/webp" });
      const fd = new FormData();
      fd.append("qr", file);
      const res = await uploadCompanyQr(fd);
      if (res.success && res.url) {
        setUrl(res.url);
        if (cropSrc) URL.revokeObjectURL(cropSrc);
        setCropSrc(null);
      } else {
        setError(res.error ?? "Upload failed.");
      }
    } catch {
      setError("Crop failed. Please try again.");
    }
    setLoading(false);
  }

  function handleCropCancel() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const res = await deleteCompanyQr();
    setDeleting(false);
    if (res.success) {
      setUrl(null);
    } else {
      setError(res.error ?? "Delete failed.");
    }
  }

  return (
    <div className="space-y-3">
      <Label>Payment QR Code</Label>
      <p className="text-xs text-muted-foreground">
        PNG, JPG, or WebP, max 1 MB. Upload your UPI / bank QR code — drag the handles to crop it square before uploading.
      </p>
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-border bg-muted/30">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Payment QR code" className="max-h-22 max-w-full object-contain p-1" />
          ) : (
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {loading ? "Uploading…" : url ? "Change QR Code" : "Upload QR Code"}
          </Button>
          {url && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {deleting ? "Removing…" : "Remove QR Code"}
            </Button>
          )}
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Crop modal */}
      <Dialog open={!!cropSrc} onOpenChange={(open) => { if (!open) handleCropCancel(); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Crop QR Code</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground -mt-2">
            Drag any corner or edge handle to resize · drag inside the selection to move it
          </p>

          <div className="overflow-auto rounded-md border border-border bg-[#111]" style={{ maxHeight: 480 }}>
            {cropSrc && (
              <ReactCrop
                crop={crop}
                onChange={(c: Crop) => setCrop(c)}
                onComplete={(c: PixelCrop) => setCompletedCrop(c)}
                ruleOfThirds
                className="block"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imgRef}
                  src={cropSrc}
                  alt="Crop preview"
                  onLoad={onImageLoad}
                  style={{ maxWidth: "100%", display: "block" }}
                />
              </ReactCrop>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCropCancel}>
              Cancel
            </Button>
            <Button type="button" disabled={loading || !completedCrop} onClick={handleCropApply}>
              {loading ? "Uploading…" : "Apply & Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CompanySettingsForm({
  company,
  settings,
}: {
  company: Company;
  settings: CompanySettings;
}) {
  return (
    <Tabs defaultValue="details">
      <TabsList>
        <TabsTrigger value="details">Company Details</TabsTrigger>
        <TabsTrigger value="banking">Banking</TabsTrigger>
        <TabsTrigger value="documents">Documents</TabsTrigger>
      </TabsList>

      <TabsContent value="details" className="mt-4">
        <CompanyDetailsTab company={company} />
      </TabsContent>

      <TabsContent value="banking" className="mt-4">
        <BankingTab settings={settings} signatureUrl={company.signature_url} qrUrl={company.payment_qr_url} />
      </TabsContent>

      <TabsContent value="documents" className="mt-4">
        <DocumentsTab settings={settings} companyName={company.name} />
      </TabsContent>
    </Tabs>
  );
}

function LogoUpload({ currentUrl }: { currentUrl: string | null }) {
  const [url, setUrl] = useState<string | null>(currentUrl);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const onCropComplete = useCallback((_: Area, areaPixels: Area) => {
    setCroppedAreaPixels(areaPixels);
  }, []);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (inputRef.current) inputRef.current.value = "";
    const objectUrl = URL.createObjectURL(file);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setCropSrc(objectUrl);
  }

  async function handleCropApply() {
    if (!cropSrc || !croppedAreaPixels) return;
    setLoading(true);
    setError(null);
    try {
      const blob = await getLogoCroppedBlob(cropSrc, croppedAreaPixels);
      const file = new File([blob], "logo.webp", { type: "image/webp" });
      const fd = new FormData();
      fd.append("logo", file);
      const res = await uploadCompanyLogo(fd);
      if (res.success && res.url) {
        setUrl(res.url);
        URL.revokeObjectURL(cropSrc);
        setCropSrc(null);
      } else {
        setError(res.error ?? "Upload failed.");
      }
    } catch {
      setError("Crop failed. Please try again.");
    }
    setLoading(false);
  }

  function handleCropCancel() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const res = await deleteCompanyLogo();
    setDeleting(false);
    if (res.success) {
      setUrl(null);
    } else {
      setError(res.error ?? "Delete failed.");
    }
  }

  return (
    <div className="space-y-3">
      <Label>Company Logo</Label>
      <p className="text-xs text-muted-foreground">
        Appears on invoices and proposals. PNG, JPG, or WebP, max 2 MB. Drag to reposition · use the slider to zoom.
      </p>
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-40 items-center justify-center rounded-md border border-dashed border-border bg-muted/30">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Company logo" className="max-h-14 max-w-full object-contain p-1" />
          ) : (
            <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileSelect}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {loading ? "Uploading…" : url ? "Change Logo" : "Upload Logo"}
          </Button>
          {url && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              className="text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {deleting ? "Removing…" : "Remove Logo"}
            </Button>
          )}
        </div>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      {/* Crop modal — fixed window, zoom + pan */}
      <Dialog open={!!cropSrc} onOpenChange={(open) => { if (!open) handleCropCancel(); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop Logo</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground -mt-2">
            Drag to reposition · use the slider to zoom in or out
          </p>

          {/* Fixed crop area */}
          <div className="relative w-full rounded-md overflow-hidden bg-[#111] border border-border" style={{ height: 180 }}>
            {cropSrc && (
              <EasyCrop
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={LOGO_ASPECT}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
                style={{
                  containerStyle: { borderRadius: "6px" },
                  cropAreaStyle: { border: "2px solid white", boxShadow: "0 0 0 9999px rgba(0,0,0,0.6)" },
                }}
              />
            )}
          </div>

          {/* Zoom slider */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, +(z - 0.1).toFixed(1)))}
              className="rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={1}
              max={4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 accent-primary"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, +(z + 0.1).toFixed(1)))}
              className="rounded p-1 text-muted-foreground hover:text-foreground"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleCropCancel}>
              Cancel
            </Button>
            <Button type="button" disabled={loading} onClick={handleCropApply}>
              {loading ? "Uploading…" : "Apply & Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CompanyDetailsTab({ company }: { company: Company }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    const result = await updateCompanyDetails(new FormData(e.currentTarget));
    setLoading(false);

    if (result.success) {
      setSuccess(true);
    } else {
      setError(result.error ?? "Failed to save.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Company Information</h2>
        <p className="text-sm text-muted-foreground">
          Basic details about your company. These appear on invoices and proposals.
        </p>
      </CardHeader>
      <CardContent>
        <div className="mb-6">
          <LogoUpload currentUrl={company.logo_url} />
        </div>
        <hr className="mb-6 border-border" />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="name">Company Name *</Label>
              <Input id="name" name="name" defaultValue={company.name} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={company.email ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                name="phone"
                defaultValue={company.phone ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                name="website"
                defaultValue={company.website ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gstin">GSTIN</Label>
              <Input
                id="gstin"
                name="gstin"
                defaultValue={company.gstin ?? ""}
                placeholder="e.g. 24AABCU9603R1ZP"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pan">PAN</Label>
              <Input
                id="pan"
                name="pan"
                defaultValue={company.pan ?? ""}
                placeholder="e.g. AABCU9603R"
              />
            </div>
          </div>

          <hr className="border-border" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address_line1">Address Line 1</Label>
              <Input
                id="address_line1"
                name="address_line1"
                defaultValue={company.address_line1 ?? ""}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address_line2">Address Line 2</Label>
              <Input
                id="address_line2"
                name="address_line2"
                defaultValue={company.address_line2 ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                name="city"
                defaultValue={company.city ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="state">State</Label>
              <select
                id="state"
                name="state"
                defaultValue={company.state ?? ""}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onChange={(e) => {
                  const selected = INDIAN_STATES.find(
                    (s) => s.name === e.target.value
                  );
                  const codeInput = document.getElementById(
                    "state_code"
                  ) as HTMLInputElement;
                  if (codeInput && selected) {
                    codeInput.value = selected.code;
                  }
                }}
              >
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="hidden"
                id="state_code"
                name="state_code"
                defaultValue={company.state_code ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pincode">Pincode</Label>
              <Input
                id="pincode"
                name="pincode"
                defaultValue={company.pincode ?? ""}
              />
            </div>
          </div>

          <StatusMessage success={success} error={error} />

          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Company Details"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function BankingTab({ settings, signatureUrl, qrUrl }: { settings: CompanySettings; signatureUrl: string | null; qrUrl: string | null }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    const formData = new FormData(e.currentTarget);
    formData.set("invoice_prefix", settings.invoice_prefix);
    formData.set("proposal_prefix", settings.proposal_prefix);

    const result = await updateCompanySettings(formData);
    setLoading(false);

    if (result.success) {
      setSuccess(true);
    } else {
      setError(result.error ?? "Failed to save.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Banking Details</h2>
        <p className="text-sm text-muted-foreground">
          Bank account details that appear on invoices for payments.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bank_name">Bank Name</Label>
              <Input
                id="bank_name"
                name="bank_name"
                defaultValue={settings.bank_name ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_account_name">Account Holder Name</Label>
              <Input
                id="bank_account_name"
                name="bank_account_name"
                defaultValue={settings.bank_account_name ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_account_number">Account Number</Label>
              <Input
                id="bank_account_number"
                name="bank_account_number"
                defaultValue={settings.bank_account_number ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_ifsc">IFSC Code</Label>
              <Input
                id="bank_ifsc"
                name="bank_ifsc"
                defaultValue={settings.bank_ifsc ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_branch">Branch</Label>
              <Input
                id="bank_branch"
                name="bank_branch"
                defaultValue={settings.bank_branch ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank_upi_id">UPI ID</Label>
              <Input
                id="bank_upi_id"
                name="bank_upi_id"
                defaultValue={settings.bank_upi_id ?? ""}
                placeholder="e.g. yourname@bankname"
              />
            </div>
          </div>

          <hr className="border-border" />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="authorized_signatory_name">
                Authorized Signatory Name
              </Label>
              <Input
                id="authorized_signatory_name"
                name="authorized_signatory_name"
                defaultValue={settings.authorized_signatory_name ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="authorized_signatory_title">
                Authorized Signatory Title
              </Label>
              <Input
                id="authorized_signatory_title"
                name="authorized_signatory_title"
                defaultValue={settings.authorized_signatory_title ?? ""}
                placeholder="e.g. Director"
              />
            </div>
          </div>

          <StatusMessage success={success} error={error} />

          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Banking Details"}
          </Button>
        </form>

        <hr className="my-6 border-border" />
        <SignatureUpload currentUrl={signatureUrl} />
        <hr className="my-6 border-border" />
        <QrUpload currentUrl={qrUrl} />
      </CardContent>
    </Card>
  );
}

function derivePrefixFromName(name: string): string {
  const words = name.trim().replace(/[^a-zA-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].substring(0, 3).toUpperCase();
  return words.map((w) => w[0]).join("").toUpperCase().substring(0, 5);
}

function DocumentsTab({ settings, companyName }: { settings: CompanySettings; companyName?: string }) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoice_prefix);
  const [proposalPrefix, setProposalPrefix] = useState(settings.proposal_prefix);

  function handleSuggest() {
    if (!companyName) return;
    const p = derivePrefixFromName(companyName);
    setInvoicePrefix(p);
    setProposalPrefix(`${p}/PROP`);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    setError(null);

    const result = await updateCompanySettings(new FormData(e.currentTarget));
    setLoading(false);

    if (result.success) {
      setSuccess(true);
    } else {
      setError(result.error ?? "Failed to save.");
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Document Settings</h2>
        <p className="text-sm text-muted-foreground">
          Prefixes, default terms, and notes for invoices and proposals.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Document Numbering</Label>
              {companyName && (
                <button
                  type="button"
                  onClick={handleSuggest}
                  className="text-xs text-primary underline underline-offset-2 hover:opacity-80"
                >
                  Suggest from company name
                </button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="invoice_prefix">Invoice Prefix *</Label>
                <Input
                  id="invoice_prefix"
                  name="invoice_prefix"
                  required
                  value={invoicePrefix}
                  onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                  placeholder="e.g. SPL"
                />
                <p className="text-xs text-muted-foreground">
                  Format: {invoicePrefix || "SPL"}/26-27/001
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="proposal_prefix">Proposal Prefix *</Label>
                <Input
                  id="proposal_prefix"
                  name="proposal_prefix"
                  required
                  value={proposalPrefix}
                  onChange={(e) => setProposalPrefix(e.target.value.toUpperCase())}
                  placeholder="e.g. SAR/PROP"
                />
                <p className="text-xs text-muted-foreground">
                  Format: {proposalPrefix || "SAR/PROP"}/26-27/001
                </p>
              </div>
            </div>
          </div>

          <hr className="border-border" />

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="default_payment_terms">Default Payment Terms</Label>
              <Textarea
                id="default_payment_terms"
                name="default_payment_terms"
                defaultValue={settings.default_payment_terms ?? ""}
                rows={3}
                placeholder="e.g. Payment due within 30 days of invoice date."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="default_invoice_notes">Default Invoice Notes</Label>
              <Textarea
                id="default_invoice_notes"
                name="default_invoice_notes"
                defaultValue={settings.default_invoice_notes ?? ""}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="default_proposal_terms">
                Default Proposal Terms & Conditions
              </Label>
              <Textarea
                id="default_proposal_terms"
                name="default_proposal_terms"
                defaultValue={settings.default_proposal_terms ?? ""}
                rows={3}
              />
            </div>
          </div>

          <StatusMessage success={success} error={error} />

          <Button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Document Settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
