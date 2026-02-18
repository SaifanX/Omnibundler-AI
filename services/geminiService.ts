
import { GoogleGenAI, Type } from "@google/genai";
import { ProjectFile } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function generateDocumentation(files: ProjectFile[]): Promise<string> {
  const codeContext = files.map(f => `File: ${f.path}\nContent:\n${f.content}`).join('\n\n---\n\n');
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are an expert technical writer. Generate a comprehensive README.md documentation for the following codebase. Include an overview, file structure explanation, and usage instructions. Use Markdown format.\n\n${codeContext}`,
    config: {
        thinkingConfig: { thinkingBudget: 0 }
    }
  });
  return response.text || "Failed to generate documentation.";
}

export async function optimizeSeoGeo(files: ProjectFile[]): Promise<any> {
  const codeContext = files.map(f => `File: ${f.path}\nContent:\n${f.content}`).join('\n\n---\n\n');
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze the following codebase and provide:
    1. A list of critical SEO meta tags (title, description, og-tags).
    2. A JSON-LD Schema.org object for the app.
    3. 5 Target keywords.
    4. 3 GEO (Generative Engine Optimization) tips to make this content more likely to be cited by LLMs.
    Return only a JSON object.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          metaTags: { type: Type.ARRAY, items: { type: Type.STRING } },
          schema: { type: Type.STRING, description: "Stringified JSON-LD" },
          keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          geoTips: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: ["metaTags", "schema", "keywords", "geoTips"]
      }
    }
  });

  try {
    return JSON.parse(response.text.trim());
  } catch (e) {
    console.error("Failed to parse SEO data", e);
    return null;
  }
}

export async function enhanceHtmlWithSeo(html: string, seoAdvice: any): Promise<string> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are a Senior SEO and Frontend Engineer. Take this HTML and the following SEO advice, and return the ENTIRE HTML file fully optimized.
    
    IMPROVEMENTS TO MAKE:
    1. Inject all meta tags into the <head>.
    2. Inject the JSON-LD Schema.org script into the <head>.
    3. Ensure the HTML is semantic (use <header>, <main>, <article>, <footer> instead of just <div>s where appropriate).
    4. Improve accessibility (ARIA roles).
    5. Enhance text snippets in the content to include target keywords naturally (GEO).
    
    SEO ADVICE:
    ${JSON.stringify(seoAdvice)}
    
    ORIGINAL HTML:
    ${html}`,
  });
  return response.text || html;
}

export async function applyAiFixes(files: ProjectFile[], userPrompt: string): Promise<ProjectFile[]> {
  const codeContext = files.map(f => `File: ${f.path}\nContent:\n${f.content}`).join('\n\n---\n\n');
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `You are an Autonomous AI Senior Software Engineer.
    
    TASK: ${userPrompt}
    
    CURRENT PROJECT FILES:
    ${codeContext}
    
    INSTRUCTIONS:
    1. Analyze the user request and the current code.
    2. Modify the code to solve the issue or implement the feature.
    3. You can modify existing files or create new ones.
    4. Return the complete updated state of ALL files that need changing or staying.
    5. Be precise, bug-free, and follow best practices.
    
    Return ONLY a JSON array of ProjectFile objects.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            path: { type: Type.STRING },
            content: { type: Type.STRING },
            type: { type: Type.STRING }
          },
          required: ["path", "content", "type"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text.trim());
  } catch (e) {
    console.error("AI Agent failed to parse output", e);
    throw new Error("The AI Agent returned an invalid response. Try rephrasing your request.");
  }
}

export async function unbundleHtml(htmlContent: string): Promise<ProjectFile[]> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `You are a Senior Software Architect. Analyze this complex single-file HTML (likely a bundled React/Web app) and RECONSTRUCT it into a clean, modular, multi-file React project structure.
    
    REQUIREMENTS:
    1. Identify logical components and extract them into separate files (e.g., components/Button.tsx, components/Header.tsx).
    2. Separate global and component-specific CSS.
    3. Create a clean index.html that would serve as the entry point.
    4. Create an App.tsx or index.tsx that wires the components back together.
    5. Preserve all original logic, state handling, and event listeners.
    6. Return a flat array of file objects.
    
    HTML CONTENT:
    ${htmlContent}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            path: { type: Type.STRING, description: "File path, e.g., src/App.tsx" },
            content: { type: Type.STRING, description: "The source code of the file" },
            type: { type: Type.STRING, description: "one of: text, image, style, script, html" }
          },
          required: ["path", "content", "type"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text.trim());
  } catch (e) {
    console.error("Failed to unbundle HTML", e);
    return [];
  }
}
