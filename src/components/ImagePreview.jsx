/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  ImageOff,
  Loader2,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

const ImagePreview = ({
  onClose,
  selectedImage,
  productCode,
  quantityNumber,
}) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [images, setImages] = useState([]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [isImgLoading, setIsImgLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const normalized = Array.isArray(selectedImage)
      ? selectedImage.filter(Boolean)
      : selectedImage
        ? [selectedImage]
        : [];
    setImages(normalized);
    setCurrentImageIndex(0);
    setZoom(1);
    setRotation(0);
    setIsImgLoading(true);
    setHasError(false);
  }, [selectedImage]);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setRotation(0);
  }, []);

  const selectIndex = useCallback(
    (idx) => {
      setCurrentImageIndex(idx);
      setIsImgLoading(true);
      setHasError(false);
      resetTransform();
    },
    [resetTransform]
  );

  const handlePrevImage = useCallback(() => {
    if (images.length <= 1) return;
    const nextIdx =
      currentImageIndex === 0 ? images.length - 1 : currentImageIndex - 1;
    selectIndex(nextIdx);
  }, [currentImageIndex, images.length, selectIndex]);

  const handleNextImage = useCallback(() => {
    if (images.length <= 1) return;
    const nextIdx =
      currentImageIndex === images.length - 1 ? 0 : currentImageIndex + 1;
    selectIndex(nextIdx);
  }, [currentImageIndex, images.length, selectIndex]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "ArrowLeft") handlePrevImage();
      else if (e.key === "ArrowRight") handleNextImage();
      else if (e.key === "Escape") onClose?.();
      else if (e.key === "+" || e.key === "=")
        setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
      else if (e.key === "-")
        setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
      else if (e.key === "0") resetTransform();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrevImage, handleNextImage, onClose, resetTransform]);

  if (images.length === 0) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm mx-4 rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-2xl"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <ImageOff className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          No Images Available
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          No preview images are attached to this record.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    );
  }

  const currentSrc = images[currentImageIndex];

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="flex w-full max-w-4xl mx-4 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Image Preview
          </h3>

          {productCode && (
            <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
              {productCode}
            </span>
          )}

          {quantityNumber && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
              QTY: {quantityNumber}
            </span>
          )}

          {images.length > 1 && (
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
              {currentImageIndex + 1} / {images.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Zoom & Rotate Controls */}
          <div className="hidden sm:inline-flex items-center gap-0.5 rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/70">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))
              }
              title="Zoom Out (-)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={resetTransform}
              title="Reset Zoom & Rotation (0)"
              className="px-2 text-[11px] font-semibold text-slate-700 hover:text-blue-600 tabular-nums cursor-pointer"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))
              }
              title="Zoom In (+)"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <div className="mx-0.5 h-4 w-px bg-slate-200" />
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              title="Rotate 90°"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <a
            href={currentSrc}
            target="_blank"
            rel="noopener noreferrer"
            title="Open Original"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          <a
            href={currentSrc}
            download
            title="Download Image"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={onClose}
            title="Close (Esc)"
            aria-label="Close preview"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-600 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Gallery Canvas */}
      <div className="relative flex h-[60vh] min-h-[320px] w-full items-center justify-center overflow-auto bg-slate-950 p-4">
        {isImgLoading && !hasError && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/60">
            <Loader2 className="h-8 w-8 animate-spin text-white/80" />
          </div>
        )}

        {hasError ? (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <ImageOff className="h-10 w-10" />
            <p className="text-xs">Unable to load image</p>
          </div>
        ) : (
          <img
            src={currentSrc}
            alt={`Preview ${currentImageIndex + 1}`}
            onLoad={() => setIsImgLoading(false)}
            onError={() => {
              setIsImgLoading(false);
              setHasError(true);
            }}
            onClick={() => setZoom((z) => (z === 1 ? 1.75 : 1))}
            style={{
              transform: `scale(${zoom}) rotate(${rotation}deg)`,
            }}
            className="max-h-full max-w-full rounded-lg object-contain transition-transform duration-200 ease-out cursor-zoom-in select-none shadow-lg"
          />
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              title="Previous (←)"
              aria-label="Previous image"
              className="absolute left-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-xs transition-all hover:bg-black/80 hover:scale-105 cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              title="Next (→)"
              aria-label="Next image"
              className="absolute right-3 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white backdrop-blur-xs transition-all hover:bg-black/80 hover:scale-105 cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-200 bg-slate-50 px-4 py-3">
          {images.map((src, idx) => {
            const isActive = idx === currentImageIndex;
            return (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => selectIndex(idx)}
                className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                  isActive
                    ? "border-blue-600 ring-2 ring-blue-500/30 scale-105"
                    : "border-transparent opacity-65 hover:opacity-100"
                }`}
              >
                <img
                  src={src}
                  alt={`Thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ImagePreview;
