import brandDnaJson from "./public/brand/brand-dna.json";

export interface BrandDnaConfig {
  brandName: string;
  tagline: string;
  edition: string;
  palette: {
    dark: {
      canvas: string;
      elevated: string;
      subtle: string;
      foreground: string;
      muted: string;
      hairline: string;
    };
    light: {
      canvas: string;
      elevated: string;
      subtle: string;
      foreground: string;
      muted: string;
      hairline: string;
    };
    accents: {
      primary: string;
      primaryName: string;
      secondary: string;
      secondaryName: string;
      warning: string;
      critical: string;
    };
  };
  typography: {
    display: string;
    ui: string;
    mono: string;
  };
  assets: {
    heroVisual: string;
    ogBanner: string;
    brandAccent: string;
  };
  locale: {
    defaultTimezone: string;
    institutionPreset: string;
  };
}

export const BRAND_DNA: BrandDnaConfig = brandDnaJson;

export const POMELLI_ASSET_PATHS = {
  heroVisual: "/brand/hero-visual.png",
  ogBanner: "/brand/og-banner.png",
  brandAccent: "/brand/brand-accent.png",
  brandDna: "/brand/brand-dna.json",
} as const;
