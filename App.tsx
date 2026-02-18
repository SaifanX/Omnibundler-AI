
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { 
  FolderPlus, 
  FileCode, 
  BookOpen, 
  Search, 
  Zap, 
  Download, 
  ChevronRight, 
  Trash2,
  FileText,
  Layout,
  Globe,
  Plus,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  Moon,
  Sun,
  UploadCloud,
  X,
  History,
  Bot,
  Send,
  Wand2,
  AlertCircle
} from 'lucide-react';
import { ProjectFile, BundlerState, TabType } from './types';
import { bundleFiles, downloadFile } from './services/bundlerService';
import { generateDocumentation, optimizeSeoGeo, unbundleHtml, enhanceHtmlWithSeo, applyAiFixes } from './services/geminiService';

const AUTOSAVE_KEY = 'omni_bundler_autosave';
const THEME_KEY = 'omni_bundler_theme';

const App: React.FC = () => {
  const [state, setState] = useState<BundlerState>({
    files: [],
    activeFilePath: null,
    bundledHtml: null,
    isProcessing: false,
    documentation: null,
    seoAdvice: null,
  });

  const [activeTab, setActiveTab] = useState<TabType>('code');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem(THEME_KEY) as 'light' | 'dark') || 'light';
  });
  const [isDragging, setIsDragging] = useState(false);
  const [showRestorePrompt, setShowRestorePrompt] = useState(false);
  const [autosaveData, setAutosaveData] = useState<ProjectFile[] | null>(null);
  
  // Agent States
  const [agentPrompt, setAgentPrompt] = useState('');
  const [agentStatus, setAgentStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const activeFile = useMemo(() => 
    state.files.find(f => f.path === state.activeFilePath), 
    [state.files, state.activeFilePath]
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(THEME_KEY, theme);

    const saved = localStorage.getItem(AUTOSAVE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.length > 0) {
        setAutosaveData(parsed);
        setShowRestorePrompt(true);
      }
    }
  }, [theme]);

  useEffect(() => {
    if (state.files.length > 0) {
      const timeout = setTimeout(() => {
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state.files));
      }, 1000);
      return () => clearTimeout(timeout);
    }
  }, [state.files]);

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    let loadedCount = 0;
    const newFiles: ProjectFile[] = [];

    fileArray.forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const path = (file as any).webkitRelativePath || file.name;
        
        const type = file.type.includes('image') ? 'image' : 
                     path.endsWith('.css') ? 'style' :
                     path.endsWith('.html') ? 'html' :
                     (path.endsWith('.js') || path.endsWith('.ts') || path.endsWith('.tsx')) ? 'script' : 'text';
        
        newFiles.push({ path, content, type });
        loadedCount++;

        if (loadedCount === fileArray.length) {
          setState(prev => ({ 
            ...prev, 
            files: [...prev.files, ...newFiles],
            activeFilePath: prev.activeFilePath || newFiles[0].path 
          }));
        }
      };
      reader.readAsText(file);
    });
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const handleBundle = () => {
    const html = bundleFiles(state.files);
    setState(prev => ({ ...prev, bundledHtml: html }));
    setActiveTab('preview');
  };

  const handleRestore = () => {
    if (autosaveData) {
      setState(prev => ({
        ...prev,
        files: autosaveData,
        activeFilePath: autosaveData[0]?.path || null
      }));
    }
    setShowRestorePrompt(false);
  };

  const discardRestore = () => {
    localStorage.removeItem(AUTOSAVE_KEY);
    setShowRestorePrompt(false);
  };

  const handleUnbundle = async () => {
    const htmlToUnbundle = prompt("Paste the bundled HTML content you want to reconstruct into React files:");
    if (!htmlToUnbundle) return;

    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const extractedFiles = await unbundleHtml(htmlToUnbundle);
      if (extractedFiles.length > 0) {
        setState(prev => ({ 
          ...prev, 
          files: extractedFiles, 
          activeFilePath: extractedFiles[0]?.path || null,
          isProcessing: false,
          bundledHtml: null
        }));
        setActiveTab('code');
      } else {
        alert("Could not reconstruct. The file might be too complex or invalid.");
        setState(prev => ({ ...prev, isProcessing: false }));
      }
    } catch (error) {
      console.error(error);
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleApplySeoToBundle = async () => {
    if (!state.bundledHtml || !state.seoAdvice) {
      alert("Please bundle your app and generate SEO advice first.");
      return;
    }
    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const enhanced = await enhanceHtmlWithSeo(state.bundledHtml, state.seoAdvice);
      setState(prev => ({ ...prev, bundledHtml: enhanced, isProcessing: false }));
      setActiveTab('preview');
    } catch (error) {
      console.error(error);
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleGenerateDocs = async () => {
    if (state.files.length === 0) return;
    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const docs = await generateDocumentation(state.files);
      setState(prev => ({ ...prev, documentation: docs, isProcessing: false }));
      setActiveTab('docs');
    } catch (error) {
      console.error(error);
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleOptimizeSeo = async () => {
    if (state.files.length === 0) return;
    setState(prev => ({ ...prev, isProcessing: true }));
    try {
      const seo = await optimizeSeoGeo(state.files);
      setState(prev => ({ ...prev, seoAdvice: seo, isProcessing: false }));
      setActiveTab('seo');
    } catch (error) {
      console.error(error);
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleAgentRequest = async () => {
    if (!agentPrompt.trim() || state.files.length === 0) return;
    
    setState(prev => ({ ...prev, isProcessing: true }));
    setAgentStatus("Analyzing project and thinking...");
    
    try {
      const updatedFiles = await applyAiFixes(state.files, agentPrompt);
      setState(prev => ({
        ...prev,
        files: updatedFiles,
        isProcessing: false,
        activeFilePath: updatedFiles[0]?.path || prev.activeFilePath
      }));
      setAgentStatus("Fixes applied successfully!");
      setAgentPrompt('');
      setTimeout(() => setAgentStatus(null), 3000);
    } catch (error: any) {
      console.error(error);
      setAgentStatus(`Error: ${error.message}`);
      setState(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const handleFileClick = (path: string) => {
    setState(prev => ({ ...prev, activeFilePath: path }));
    setActiveTab('code');
  };

  const removeFile = (path: string) => {
    setState(prev => ({
      ...prev,
      files: prev.files.filter(f => f.path !== path),
      activeFilePath: prev.activeFilePath === path ? null : prev.activeFilePath
    }));
  };

  return (
    <div className={`flex h-screen overflow-hidden font-sans transition-colors duration-200 ${theme === 'dark' ? 'bg-slate-950 text-slate-100 dark' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Restore Prompt Overlay */}
      {showRestorePrompt && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-indigo-600 text-white px-6 py-3 rounded-xl shadow-2xl flex items-center gap-4 border border-indigo-500/50 backdrop-blur-md">
            <History className="w-5 h-5" />
            <div className="text-sm">
              <span className="font-bold">Unsaved changes found.</span> Would you like to restore them?
            </div>
            <div className="flex items-center gap-2 ml-4">
              <button onClick={handleRestore} className="bg-white text-indigo-600 px-3 py-1 rounded-md text-xs font-bold hover:bg-indigo-50 transition-colors">Restore</button>
              <button onClick={discardRestore} className="text-white/80 hover:text-white p-1"><X className="w-4 h-4" /></button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside 
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`w-72 border-r flex flex-col relative transition-all duration-200 ${
          theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        } ${isDragging ? 'ring-4 ring-indigo-500 ring-inset' : ''}`}
      >
        {isDragging && (
          <div className="absolute inset-0 bg-indigo-500/10 flex items-center justify-center pointer-events-none z-20">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-xl flex flex-col items-center gap-2 border-2 border-dashed border-indigo-500">
              <UploadCloud className="w-8 h-8 text-indigo-500 animate-bounce" />
              <p className="text-sm font-bold text-indigo-600">Drop files here</p>
            </div>
          </div>
        )}

        <div className={`p-4 border-b flex items-center gap-2 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-100'}`}>
          <div className="bg-indigo-600 p-1.5 rounded-lg shadow-lg shadow-indigo-500/20">
            <Zap className="w-5 h-5 text-white fill-white" />
          </div>
          <h1 className="font-bold text-lg tracking-tight">OmniBundler</h1>
        </div>

        <div className="p-4 space-y-2 flex-1 overflow-y-auto custom-scrollbar">
          <div className="flex items-center justify-between mb-2">
            <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Project Files</span>
            <div className="flex gap-1">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="hover:bg-indigo-50 dark:hover:bg-slate-800 p-1.5 rounded-md transition-colors text-indigo-600" 
                title="Add Files"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button 
                onClick={() => folderInputRef.current?.click()}
                className="hover:bg-indigo-50 dark:hover:bg-slate-800 p-1.5 rounded-md transition-colors text-indigo-600" 
                title="Upload Folder"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </div>
            <input type="file" multiple className="hidden" ref={fileInputRef} onChange={(e) => handleFileUpload(e.target.files)} />
            <input type="file" multiple webkitdirectory="" directory="" className="hidden" ref={folderInputRef} onChange={(e) => handleFileUpload(e.target.files)} />
          </div>

          {state.files.length === 0 && !isDragging && (
            <div className="py-12 px-4 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <UploadCloud className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
              <p className={`text-xs ${theme === 'dark' ? 'text-slate-600' : 'text-slate-400'}`}>Drag & drop files or folders here</p>
            </div>
          )}

          <ul className="space-y-1">
            {state.files.map((file) => (
              <li 
                key={file.path} 
                className={`group flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-all ${
                  state.activeFilePath === file.path 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20' 
                    : theme === 'dark' ? 'text-slate-400 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
                }`}
                onClick={() => handleFileClick(file.path)}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <FileCode className={`w-4 h-4 flex-shrink-0 ${state.activeFilePath === file.path ? 'text-white' : 'text-slate-400'}`} />
                  <span className="text-sm truncate font-medium">{file.path}</span>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); removeFile(file.path); }}
                  className={`opacity-0 group-hover:opacity-100 p-1 transition-opacity ${
                    state.activeFilePath === file.path ? 'hover:text-red-200 text-white' : 'hover:text-red-500 text-slate-400'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={`p-4 border-t space-y-2 ${theme === 'dark' ? 'border-slate-800' : 'border-slate-200'}`}>
          <button 
            onClick={handleBundle}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-indigo-500/25 group active:scale-95"
          >
            <Zap className="w-4 h-4 group-hover:animate-pulse" />
            Bundle App
          </button>
          <button 
            onClick={handleUnbundle}
            className={`w-full text-sm font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95 ${
              theme === 'dark' ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            Reconstruct React
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header Tabs */}
        <header className={`h-16 border-b flex items-center justify-between px-6 sticky top-0 z-10 ${
          theme === 'dark' ? 'bg-slate-900/80 border-slate-800 backdrop-blur-md' : 'bg-white/80 border-slate-200 backdrop-blur-md'
        }`}>
          <div className="flex items-center gap-8 h-full">
            <button 
              onClick={() => setActiveTab('code')}
              className={`flex items-center gap-2 h-full border-b-2 text-sm font-bold transition-all px-1 ${
                activeTab === 'code' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <FileCode className="w-4 h-4" />
              Editor
            </button>
            <button 
              onClick={() => setActiveTab('agent')}
              className={`flex items-center gap-2 h-full border-b-2 text-sm font-bold transition-all px-1 ${
                activeTab === 'agent' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Bot className="w-4 h-4" />
              AI Agent
            </button>
            <button 
              onClick={() => setActiveTab('docs')}
              className={`flex items-center gap-2 h-full border-b-2 text-sm font-bold transition-all px-1 ${
                activeTab === 'docs' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Docs
            </button>
            <button 
              onClick={() => setActiveTab('seo')}
              className={`flex items-center gap-2 h-full border-b-2 text-sm font-bold transition-all px-1 ${
                activeTab === 'seo' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Search className="w-4 h-4" />
              SEO & GEO
            </button>
            <button 
              onClick={() => setActiveTab('preview')}
              className={`flex items-center gap-2 h-full border-b-2 text-sm font-bold transition-all px-1 ${
                activeTab === 'preview' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Globe className="w-4 h-4" />
              Preview
            </button>
          </div>

          <div className="flex items-center gap-4">
            {state.isProcessing && (
              <div className="flex items-center gap-2 text-indigo-600">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-indigo-600 border-t-transparent"></div>
                <span className="text-[10px] font-bold uppercase tracking-wider">AI Working</span>
              </div>
            )}
            
            <button 
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className={`p-2 rounded-lg transition-all ${theme === 'dark' ? 'bg-slate-800 text-yellow-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              title="Toggle Dark Mode"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className={`h-6 w-[1px] ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200'}`}></div>

            <button 
              onClick={handleGenerateDocs}
              className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 border ${
                theme === 'dark' ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              AI Docs
            </button>
            <button 
              onClick={handleOptimizeSeo}
              className="px-4 py-2 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/20 active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5" />
              SEO Boost
            </button>
          </div>
        </header>

        {/* Content View */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'code' && (
            <div className="h-full flex flex-col">
              {activeFile ? (
                <>
                  <div className={`border-b px-6 py-2 flex items-center justify-between ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                    <span className={`text-[10px] font-mono font-bold tracking-tight ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>{activeFile.path}</span>
                    <button 
                      onClick={() => downloadFile(activeFile.content, activeFile.path, 'text/plain')}
                      className="text-indigo-600 hover:text-indigo-800 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Export
                    </button>
                  </div>
                  <textarea 
                    value={activeFile.content}
                    onChange={(e) => {
                      const newContent = e.target.value;
                      setState(prev => ({
                        ...prev,
                        files: prev.files.map(f => f.path === activeFile.path ? { ...f, content: newContent } : f)
                      }));
                    }}
                    className={`flex-1 w-full p-8 font-mono text-sm resize-none focus:outline-none leading-relaxed transition-colors duration-200 ${
                      theme === 'dark' ? 'bg-slate-950 text-slate-300' : 'bg-white text-slate-800'
                    }`}
                    spellCheck={false}
                    placeholder="Start typing or upload your project files..."
                  />
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-20 text-center animate-in fade-in zoom-in duration-500">
                  <div className={`p-8 rounded-full mb-6 ${theme === 'dark' ? 'bg-slate-900' : 'bg-indigo-50'}`}>
                    <FileText className={`w-16 h-16 opacity-30 ${theme === 'dark' ? 'text-slate-400' : 'text-indigo-600'}`} />
                  </div>
                  <h3 className="text-xl font-bold mb-2">Editor Empty</h3>
                  <p className={`max-w-xs mx-auto text-sm ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Upload files, folders, or drag & drop them into the sidebar to start building your bundle.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'agent' && (
            <div className="h-full flex flex-col p-10 max-w-4xl mx-auto overflow-y-auto custom-scrollbar">
              <div className="flex items-center gap-4 mb-8">
                <div className="bg-indigo-600 p-3 rounded-2xl shadow-xl shadow-indigo-500/20">
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-3xl font-black tracking-tighter">AI Project Agent</h2>
                  <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>Describe an issue or feature, and the agent will modify your files autonomously.</p>
                </div>
              </div>

              <div className={`p-8 rounded-3xl border ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-xl shadow-slate-200/50'}`}>
                <label className="block text-xs font-bold uppercase tracking-widest text-indigo-600 mb-3">Task Description</label>
                <textarea 
                  value={agentPrompt}
                  onChange={(e) => setAgentPrompt(e.target.value)}
                  placeholder="e.g. Fix the centering of the main title in index.html, or Add a new utility function to calculate dates..."
                  className={`w-full h-40 p-5 rounded-2xl border resize-none focus:ring-4 focus:ring-indigo-500/10 focus:outline-none transition-all mb-4 leading-relaxed ${
                    theme === 'dark' ? 'bg-slate-950 border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                />
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {agentStatus && (
                      <div className={`flex items-center gap-2 text-sm font-medium ${agentStatus.startsWith('Error') ? 'text-red-500' : 'text-indigo-600'}`}>
                        {agentStatus.startsWith('Error') ? <AlertCircle className="w-4 h-4" /> : <Wand2 className="w-4 h-4 animate-spin" />}
                        {agentStatus}
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={handleAgentRequest}
                    disabled={!agentPrompt.trim() || state.isProcessing || state.files.length === 0}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-bold flex items-center gap-2 transition-all shadow-xl shadow-indigo-500/20 active:scale-95 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    Dispatch Agent
                  </button>
                </div>
              </div>

              <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-900/50 border-slate-800' : 'bg-indigo-50/50 border-indigo-100'}`}>
                  <h4 className="text-sm font-bold mb-2 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-indigo-600" />
                    How it works
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    The agent receives your entire codebase as context. It identifies the necessary logical changes and applies them directly to your project state.
                  </p>
                </div>
                <div className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-900/50 border-slate-800' : 'bg-indigo-50/50 border-indigo-100'}`}>
                  <h4 className="text-sm font-bold mb-2 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    Safe & Transparent
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Changes are instantly updated in the editor. You can review them, undo manually, or ask the agent to iterate on the fix.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'docs' && (
            <div className="h-full overflow-y-auto p-10 max-w-5xl mx-auto custom-scrollbar">
              {state.documentation ? (
                <article className={`prose max-w-none prose-indigo ${theme === 'dark' ? 'prose-invert' : ''}`}>
                  <h1 className="text-4xl font-black mb-8 tracking-tighter">Project Documentation</h1>
                  <div className={`whitespace-pre-wrap font-sans leading-relaxed p-10 rounded-2xl border ${
                    theme === 'dark' ? 'bg-slate-900/50 border-slate-800 text-slate-300' : 'bg-white border-slate-100 text-slate-700 shadow-sm'
                  }`}>
                    {state.documentation}
                  </div>
                </article>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-20 text-center">
                  <BookOpen className="w-16 h-16 mb-6 opacity-10 text-indigo-600" />
                  <h3 className="text-xl font-bold mb-2">Documentation Hub</h3>
                  <p className={`max-w-xs mx-auto text-sm ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Generate a full README and documentation for your multi-file project using Gemini AI.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'seo' && (
            <div className="h-full overflow-y-auto p-10 max-w-5xl mx-auto custom-scrollbar">
              {state.seoAdvice ? (
                <div className="space-y-10 pb-20">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-3xl font-black tracking-tighter">Search Engine Optimization</h2>
                      <p className={`text-sm ${theme === 'dark' ? 'text-slate-400' : 'text-slate-500'}`}>AI-powered meta generation and Generative Engine Optimization.</p>
                    </div>
                    <button 
                      onClick={handleApplySeoToBundle}
                      className="px-6 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
                    >
                      <ShieldCheck className="w-5 h-5" />
                      Inject & Verify
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <section className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                      <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Search className="w-5 h-5 text-indigo-600" />
                        Semantic Meta Tags
                      </h3>
                      <div className="space-y-2">
                        {state.seoAdvice.metaTags.map((tag, i) => (
                          <div key={i} className={`p-2.5 rounded-lg text-xs font-mono break-all border transition-colors ${
                            theme === 'dark' ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-100 text-slate-600'
                          }`}>
                            {tag}
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                      <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-indigo-600" />
                        GEO Intelligence
                      </h3>
                      <div className={`p-4 border rounded-xl mb-4 ${theme === 'dark' ? 'bg-indigo-950/20 border-indigo-900/50 text-indigo-300' : 'bg-indigo-50 border-indigo-100 text-indigo-800'}`}>
                        <p className="text-xs font-bold uppercase tracking-widest mb-1">AI Recommendation</p>
                        <p className="text-sm leading-relaxed">
                          LLMs prioritize structured, factual content. These semantic identifiers help search engines cite your app.
                        </p>
                      </div>
                      <ul className="space-y-4">
                        {state.seoAdvice.geoTips.map((tip, i) => (
                          <li key={i} className="flex gap-4 text-sm leading-relaxed">
                            <div className="w-6 h-6 rounded-full bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0 text-indigo-600 dark:text-indigo-400 text-xs font-bold">{i+1}</div>
                            <span className={theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>

                  <section className={`p-6 rounded-2xl border ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
                    <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                      <Layout className="w-5 h-5 text-indigo-600" />
                      Schema.org Graph
                    </h3>
                    <pre className={`p-6 rounded-xl text-xs overflow-x-auto custom-scrollbar leading-relaxed font-mono ${
                      theme === 'dark' ? 'bg-slate-950 text-indigo-300' : 'bg-slate-900 text-indigo-200'
                    }`}>
                      {state.seoAdvice.schema}
                    </pre>
                  </section>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-20 text-center">
                  <Search className="w-16 h-16 mb-6 opacity-10 text-indigo-600" />
                  <h3 className="text-xl font-bold mb-2">SEO Optimizer</h3>
                  <p className={`max-w-xs mx-auto text-sm ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Boost your application's visibility with automated Meta Tags, JSON-LD Schema, and AI-driven Generative Engine Optimization.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="h-full flex flex-col">
              <div className={`border-b px-6 py-3 flex items-center justify-between ${theme === 'dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center gap-3">
                  <span className={`text-[10px] font-bold uppercase tracking-widest ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>Isolated Browser Sandbox</span>
                  {state.bundledHtml?.includes('application/ld+json') && (
                    <div className="flex items-center gap-1.5 px-2 py-0.5 bg-green-500/10 text-green-600 text-[9px] font-black rounded-full uppercase tracking-widest border border-green-500/20">
                      <ShieldCheck className="w-3 h-3" /> SEO Optimized
                    </div>
                  )}
                </div>
                <button 
                  onClick={() => state.bundledHtml && downloadFile(state.bundledHtml, 'index.html', 'text/html')}
                  disabled={!state.bundledHtml}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all shadow-lg shadow-indigo-500/20 disabled:opacity-30 active:scale-95"
                >
                  <Download className="w-4 h-4" /> Export Bundle
                </button>
              </div>
              {state.bundledHtml ? (
                <iframe 
                  title="Preview"
                  srcDoc={state.bundledHtml}
                  className="flex-1 w-full bg-white"
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-20 text-center">
                  <div className={`p-10 rounded-full mb-6 ${theme === 'dark' ? 'bg-slate-900' : 'bg-indigo-50'}`}>
                    <Globe className={`w-20 h-20 opacity-20 ${theme === 'dark' ? 'text-slate-400' : 'text-indigo-600'}`} />
                  </div>
                  <h3 className="text-2xl font-black tracking-tight mb-3">No Bundle Generated</h3>
                  <p className={`max-w-sm mx-auto text-sm leading-relaxed ${theme === 'dark' ? 'text-slate-500' : 'text-slate-400'}`}>
                    Ready to see the magic? Click <strong>Bundle App</strong> to merge all your React files into a single, lightning-fast HTML distribution.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
