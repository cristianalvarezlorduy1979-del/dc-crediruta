import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Image as ImageIcon, Trash2 } from 'lucide-react';
import { compressImageFile } from '../utils/image';

interface PhotoCaptureFieldProps {
  label: string;
  helperText?: string;
  value: string;
  required?: boolean;
  onChange: (dataUrl: string) => void;
}

export const PhotoCaptureField: React.FC<PhotoCaptureFieldProps> = ({
  label,
  helperText,
  value,
  required = true,
  onChange,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
    } catch {
      // ignore invalid file
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div
      className={`rounded-xl border p-3 transition-colors ${
        value ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <div className="text-xs font-bold text-slate-800">
            {label} {required && <span className="text-red-500">*</span>}
          </div>
          {helperText && <div className="text-[11px] text-slate-500">{helperText}</div>}
        </div>
        {value ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
            <CheckCircle2 className="w-3 h-3" /> Lista
          </span>
        ) : (
          <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">
            Obligatoria
          </span>
        )}
      </div>

      {/* Inputs ocultos: uno abre cámara trasera directa en celular, el otro galería/archivo */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {value ? (
        <div className="flex items-center gap-3">
          <img
            src={value}
            alt={label}
            className="w-20 h-16 object-cover rounded-lg border border-slate-200 bg-white shrink-0"
          />
          <div className="flex flex-wrap gap-1.5 flex-1">
            <button
              type="button"
              disabled={processing}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold"
            >
              <Camera className="w-3.5 h-3.5" /> Repetir foto
            </button>
            <button
              type="button"
              onClick={() => onChange('')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 bg-white text-[11px] font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" /> Quitar
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={processing}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Camera className="w-4 h-4" />
            {processing ? 'Procesando...' : 'Tomar Foto'}
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            <ImageIcon className="w-4 h-4" /> Galería
          </button>
        </div>
      )}
    </div>
  );
};
