
import { ProjectFile } from "../types";

export function bundleFiles(files: ProjectFile[]): string {
  // Find primary HTML or create base
  const htmlFile = files.find(f => f.path.endsWith('.html')) || { content: '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><div id="root"></div></body></html>' };
  
  const cssFiles = files.filter(f => f.path.endsWith('.css'));
  const jsFiles = files.filter(f => f.path.endsWith('.js') || f.path.endsWith('.ts') || f.path.endsWith('.tsx') || f.path.endsWith('.jsx'));
  
  // Extract external script tags from original source files if any were provided as text
  const externalDependencies = files.filter(f => f.content.includes('<script src=') || f.content.includes('<link rel="stylesheet" href='));

  let bundled = htmlFile.content;

  // 1. Inject Styles
  const combinedCss = cssFiles.map(f => `/* Source: ${f.path} */\n${f.content}`).join('\n');
  if (combinedCss) {
    const styleTag = `<style>\n${combinedCss}\n</style>`;
    if (bundled.includes('</head>')) {
      bundled = bundled.replace('</head>', `${styleTag}\n</head>`);
    } else {
      bundled = bundled.replace('<body>', `<head>${styleTag}</head><body>`);
    }
  }

  // 2. Inject External Dependencies (Heuristic)
  // We look for patterns in the source that suggest external CDNs
  const cdnLinks: string[] = [];
  files.forEach(f => {
    const matches = f.content.match(/https:\/\/[\w\d.\/-]+\.(js|css)/g);
    if (matches) {
      matches.forEach(m => {
        if (m.endsWith('.js')) cdnLinks.push(`<script src="${m}"></script>`);
        if (m.endsWith('.css')) cdnLinks.push(`<link rel="stylesheet" href="${m}">`);
      });
    }
  });
  
  const uniqueCdns = Array.from(new Set(cdnLinks)).join('\n');
  if (uniqueCdns) {
    bundled = bundled.replace('</head>', `${uniqueCdns}\n</head>`);
  }

  // 3. Inject Scripts (Bundled logic)
  // We use an IIFE to scope the individual "files" and simulate a module environment
  const combinedJs = jsFiles.map(f => `
// --- START OF FILE: ${f.path} ---
(function() {
  ${f.content}
})();
// --- END OF FILE: ${f.path} ---
`).join('\n');

  if (combinedJs) {
    const scriptTag = `<script type="module">\n${combinedJs}\n</script>`;
    if (bundled.includes('</body>')) {
      bundled = bundled.replace('</body>', `${scriptTag}\n</body>`);
    } else {
      bundled += scriptTag;
    }
  }

  return bundled;
}

export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
