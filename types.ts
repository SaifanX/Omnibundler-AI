
export interface ProjectFile {
  path: string;
  content: string;
  type: 'text' | 'image' | 'style' | 'script' | 'html';
}

export interface BundlerState {
  files: ProjectFile[];
  activeFilePath: string | null;
  bundledHtml: string | null;
  isProcessing: boolean;
  documentation: string | null;
  seoAdvice: {
    metaTags: string[];
    schema: string;
    keywords: string[];
    geoTips: string[];
  } | null;
}

export type TabType = 'code' | 'docs' | 'seo' | 'preview' | 'agent';
