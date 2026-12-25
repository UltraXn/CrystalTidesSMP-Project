import React, { useState, useRef } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { uploadImage, ImageBucket } from '../../services/uploadService';

interface ImageUploaderProps {
  onImageUploaded: (url: string) => void;
  currentImage?: string;
  bucketName?: ImageBucket;
  folderPath?: string;
  className?: string;
}

const processImage = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const MAX_WIDTH = 512;
    const MAX_HEIGHT = 512;
    let width = bitmap.width;
    let height = bitmap.height;

    if (width > height) {
      if (width > MAX_WIDTH) {
        height *= MAX_WIDTH / width;
        width = MAX_WIDTH;
      }
    } else if (height > MAX_HEIGHT) {
      width *= MAX_HEIGHT / height;
      height = MAX_HEIGHT;
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas context failed');
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Conversion failed'));
        },
        'image/webp',
        0.85,
      );
    });
  } finally {
    bitmap.close();
  }
};

function renderUploadIcon(uploading: boolean, currentImage?: string) {
  if (uploading) {
    return <Loader2 className="animate-spin text-white/80" size={20} aria-hidden="true" />;
  }
  if (currentImage) {
    return (
      <img
        src={currentImage}
        alt="Uploaded"
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
    );
  }
  return <Upload size={20} className="text-white/75" aria-hidden="true" />;
}

export default function ImageUploader({
  onImageUploaded,
  currentImage,
  bucketName = 'content',
  folderPath = 'uploads',
  className = '',
}: Readonly<ImageUploaderProps>) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const webpBlob = await processImage(file);
      // Server-validated upload (magic bytes checked in backend)
      const publicUrl = await uploadImage(webpBlob, bucketName, folderPath);
      onImageUploaded(publicUrl);
    } catch (error) {
      console.error('Upload failed:', error);
      alert(
        t(
          'common.image_upload_error',
          'Error al subir imagen. Verifica permisos o consola.',
        ),
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className={`image-uploader ${className}`}
      style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}
    >
      <button
        type="button"
        className="uploader-preview transition-[border-color,transform] hover:border-white/60 active:scale-[0.96]"
        style={{
          width: '64px',
          height: '64px',
          borderRadius: '12px',
          background: 'rgba(0,0,0,0.4)',
          border: '1px dashed rgba(255,255,255,0.4)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          overflow: 'hidden',
          position: 'relative',
          padding: 0,
        }}
        aria-label={
          currentImage
            ? t('common.change_uploaded_image', 'Cambiar imagen subida')
            : t('common.upload_image', 'Subir imagen')
        }
        onClick={() => fileInputRef.current?.click()}
      >
        {renderUploadIcon(uploading, currentImage)}
      </button>
      <input
        aria-label={t('common.select_image_file', 'Seleccionar archivo de imagen')}
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        style={{ display: 'none' }}
      />
      <button
        aria-label={
          currentImage
            ? t('common.change_image', 'Cambiar imagen')
            : t('common.upload_image_webp', 'Subir imagen en formato WebP')
        }
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex min-h-11 items-center text-left text-xs text-gray-200 underline underline-offset-4 transition-colors hover:text-white active:scale-[0.96]"
      >
        {currentImage
          ? t('common.change_image_label', 'Cambiar Imagen')
          : t('common.upload_image_label', 'Subir Imagen (WebP)')}
      </button>
    </div>
  );
}
