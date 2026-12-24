import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_DISPLAY_PREVIEW_WIDTH } from '../utils/photoProtection';

export interface PhotoProtectionSettings {
  watermarkLabel: string;
  maxPreviewWidth: number;
  enableWatermark: boolean;
}

const DEFAULT_SETTINGS: PhotoProtectionSettings = {
  watermarkLabel: 'Protected Archive',
  maxPreviewWidth: DEFAULT_DISPLAY_PREVIEW_WIDTH,
  enableWatermark: true,
};

const PhotoProtectionContext = createContext<PhotoProtectionSettings>(DEFAULT_SETTINGS);

export function PhotoProtectionProvider({
  watermarkLabel,
  maxPreviewWidth = DEFAULT_DISPLAY_PREVIEW_WIDTH,
  enableWatermark = true,
  children,
}: {
  watermarkLabel: string;
  maxPreviewWidth?: number;
  enableWatermark?: boolean;
  children: ReactNode;
}) {
  return (
    <PhotoProtectionContext.Provider value={{ watermarkLabel, maxPreviewWidth, enableWatermark }}>
      {children}
    </PhotoProtectionContext.Provider>
  );
}

export function usePhotoProtection(): PhotoProtectionSettings {
  return useContext(PhotoProtectionContext);
}
