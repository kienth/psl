"use client";

import React, { useEffect, useState } from "react";
import { ExternalLink, Image as ImageIcon, Loader2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export interface ReceiptAttachment {
  url: string;
  name: string;
}

function extractDriveFileId(url: string): string | null {
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  const idParam = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return idParam ? idParam[1] : null;
}

interface ReceiptDialogProps {
  attachment: ReceiptAttachment | null;
  onClose: () => void;
}

export function ReceiptDialog({ attachment, onClose }: ReceiptDialogProps) {
  const [loading, setLoading] = useState(true);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setLoading(true);
    setImgFailed(false);
  }, [attachment?.url]);

  const isDataImage = attachment?.url.startsWith("data:image/") ?? false;
  const driveId = attachment && !isDataImage ? extractDriveFileId(attachment.url) : null;
  const imgSrc = isDataImage
    ? attachment?.url
    : driveId
    ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`
    : attachment?.url;

  return (
    <Dialog
      open={Boolean(attachment)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Receipt Attachment"
      description={attachment?.name || "Uploaded proof image"}
      className="sm:max-w-xl"
    >
      {attachment && (
        <div className="space-y-4 min-w-0">
          <div className="relative flex min-h-[220px] max-h-[58dvh] w-full items-center justify-center overflow-hidden rounded-xl border bg-slate-50 p-2">
            {!imgFailed && imgSrc ? (
              <>
                {loading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    <span>Loading receipt preview...</span>
                  </div>
                )}
                <img
                  src={imgSrc}
                  alt={attachment.name}
                  onLoad={() => setLoading(false)}
                  onError={() => {
                    setLoading(false);
                    setImgFailed(true);
                  }}
                  className={`max-h-[54dvh] max-w-full w-auto rounded-lg object-contain transition-opacity duration-200 ${
                    loading ? "opacity-0" : "opacity-100"
                  }`}
                />
              </>
            ) : driveId ? (
              <iframe
                src={`https://drive.google.com/file/d/${driveId}/preview`}
                title={attachment.name}
                className="h-[52dvh] w-full rounded-lg border-0 bg-white"
                allow="autoplay"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  Preview unavailable
                </p>
                <p className="text-xs text-muted-foreground max-w-xs">
                  Open the file directly in Google Drive to inspect the full
                  resolution receipt.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-1 min-w-0">
            <div
              className="truncate text-xs text-muted-foreground min-w-0 sm:max-w-[260px]"
              title={attachment.name}
            >
              {attachment.name}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end shrink-0">
              {!isDataImage && (
                <a
                  href={attachment.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 sm:h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3.5 text-sm font-medium shadow-xs transition-colors hover:bg-accent"
                >
                  Open in Drive <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <Button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto"
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
