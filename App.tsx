import React, { useState, useCallback, useMemo } from 'react';
import { Mode } from './types';
import { generateImage, editImage, analyzeImage } from './services/geminiService';
import Spinner from './components/Spinner';
import { SparklesIcon, PencilIcon, SearchIcon, UploadIcon } from './components/icons';

// Fix: Moved TabButton component outside of the App component.
// Defining components inside other components causes them to be recreated on every render,
// which can lead to performance issues and bugs with state and hooks.
// This also resolves the TypeScript error where 'children' was not being correctly inferred.
const TabButton = ({ activeMode, targetMode, children, onClick }: {activeMode: Mode, targetMode: Mode, children: React.ReactNode, onClick: (mode: Mode) => void}) => {
  const isActive = activeMode === targetMode;
  return (
      <button
        onClick={() => onClick(targetMode)}
        className={`flex items-center space-x-2 px-4 py-3 text-sm md:text-base font-medium rounded-t-lg transition-colors focus:outline-none ${
          isActive
            ? 'bg-gray-800 text-white border-b-2 border-blue-500'
            : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
        }`}
      >
        {children}
      </button>
  )
}

const App: React.FC = () => {
  const [mode, setMode] = useState<Mode>('generate');
  const [prompt, setPrompt] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFilePreview, setUploadedFilePreview] = useState<string | null>(null);
  
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if(file.size > 4 * 1024 * 1024) {
        setError("File size cannot exceed 4MB.");
        return;
      }
      setUploadedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedFilePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setResultImage(null);
      setAnalysisResult(null);
      setError(null);
    }
  };

  const clearStateForModeChange = (newMode: Mode) => {
    setMode(newMode);
    setPrompt('');
    setUploadedFile(null);
    setUploadedFilePreview(null);
    setResultImage(null);
    setAnalysisResult(null);
    setError(null);
  };
  
  const handleGenerate = useCallback(async () => {
    if (!prompt) {
      setError('Please enter a prompt.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setResultImage(null);
    try {
      const imageUrl = await generateImage(prompt);
      setResultImage(imageUrl);
    } catch (e: any) {
      setError(e.message || 'An error occurred while generating the image.');
    } finally {
      setIsLoading(false);
    }
  }, [prompt]);

  const handleEdit = useCallback(async () => {
    if (!uploadedFile) {
      setError('Please upload an image.');
      return;
    }
    if (!prompt) {
      setError('Please enter an editing instruction.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setResultImage(null);
    try {
      const imageUrl = await editImage(uploadedFile, prompt);
      setResultImage(imageUrl);
    } catch (e: any) {
      setError(e.message || 'An error occurred while editing the image.');
    } finally {
      setIsLoading(false);
    }
  }, [prompt, uploadedFile]);

  const handleAnalyze = useCallback(async () => {
    if (!uploadedFile) {
      setError('Please upload an image.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);
    try {
      const analysis = await analyzeImage(uploadedFile, prompt || 'Provide general suggestions.');
      setAnalysisResult(analysis);
    } catch (e: any) {
      setError(e.message || 'An error occurred while analyzing the image.');
    } finally {
      setIsLoading(false);
    }
  }, [prompt, uploadedFile]);

  const currentActionHandler = useMemo(() => {
    switch(mode) {
      case 'generate': return handleGenerate;
      case 'edit': return handleEdit;
      case 'analyze': return handleAnalyze;
    }
  }, [mode, handleGenerate, handleEdit, handleAnalyze]);

  const buttonText = useMemo(() => {
    switch(mode) {
      case 'generate': return 'Generate';
      case 'edit': return 'Apply Magic Edit';
      case 'analyze': return 'Analyze Thumbnail';
    }
  }, [mode]);

  const renderContent = () => {
    const sharedPromptPlaceholder = mode === 'generate' 
      ? "e.g., A vibrant synthwave landscape, 16:9 aspect ratio" 
      : mode === 'edit'
      ? "e.g., Add a retro cinematic filter"
      : "e.g., Make the colors pop more";

    const showUpload = mode === 'edit' || mode === 'analyze';
    const showResultImage = resultImage && (mode === 'generate' || mode === 'edit');
    const showAnalysis = analysisResult && mode === 'analyze';

    return (
      <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
        {showUpload && (
          <div className="w-full mb-8">
            <label htmlFor="file-upload" className="block text-sm font-medium text-gray-400 mb-2">Upload Image</label>
            <div className="mt-2 flex justify-center rounded-lg border border-dashed border-gray-600 px-6 py-10 bg-gray-800/50 hover:border-blue-500 transition">
              <div className="text-center">
                {uploadedFilePreview ? (
                   <img src={uploadedFilePreview} alt="Upload preview" className="mx-auto h-32 w-auto object-contain rounded-md"/>
                ) : (
                  <UploadIcon className="mx-auto h-12 w-12 text-gray-500" />
                )}
                <div className="mt-4 flex text-sm leading-6 text-gray-400">
                  <label htmlFor="file-upload" className="relative cursor-pointer rounded-md font-semibold text-blue-500 hover:text-blue-400">
                    <span>{uploadedFile ? 'Change file' : 'Upload a file'}</span>
                    <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/png, image/jpeg, image/webp" onChange={handleFileChange} />
                  </label>
                  <p className="pl-1">{!uploadedFile && 'or drag and drop'}</p>
                </div>
                <p className="text-xs leading-5 text-gray-500">PNG, JPG, WEBP up to 4MB</p>
              </div>
            </div>
          </div>
        )}

        <div className="w-full relative">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={sharedPromptPlaceholder}
            className="w-full p-4 pr-32 bg-gray-800 border border-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none transition"
            rows={2}
          />
          <button
            onClick={currentActionHandler}
            disabled={isLoading}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 text-white font-semibold py-2 px-4 rounded-md flex items-center transition-colors"
          >
            {isLoading ? <Spinner /> : <span>{buttonText}</span>}
          </button>
        </div>

        {error && <div className="mt-4 text-red-400 bg-red-900/50 p-3 rounded-md w-full text-center">{error}</div>}

        <div className="mt-8 w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {mode === 'edit' && uploadedFilePreview && (
            <div className="flex flex-col items-center">
              <h3 className="text-lg font-semibold text-gray-400 mb-2">Original</h3>
              <img src={uploadedFilePreview} alt="Original" className="rounded-lg shadow-lg w-full"/>
            </div>
          )}

          {showResultImage && (
             <div className={`flex flex-col items-center ${mode === 'edit' ? '' : 'md:col-span-2'}`}>
               <h3 className="text-lg font-semibold text-gray-400 mb-2">{mode === 'edit' ? 'Edited' : 'Result'}</h3>
               <img src={resultImage} alt="Generated or edited result" className="rounded-lg shadow-lg w-full"/>
             </div>
          )}
        </div>
        
        {showAnalysis && (
          <div className="mt-8 w-full bg-gray-800/50 p-6 rounded-lg border border-gray-700">
             <h3 className="text-lg font-semibold text-gray-300 mb-4">Analysis Result</h3>
             <div className="text-gray-300 whitespace-pre-wrap font-mono text-sm leading-relaxed">{analysisResult}</div>
          </div>
        )}

      </div>
    );
  };
  
  return (
    <div className="bg-gray-900 text-white min-h-screen font-sans">
      {isLoading && (
        <div className="fixed inset-0 bg-black/50 z-50 flex justify-center items-center">
          <div className="bg-gray-800 p-6 rounded-lg flex flex-col items-center space-y-4">
             <Spinner />
             <p className="text-lg font-medium text-gray-300">AI is thinking...</p>
          </div>
        </div>
      )}
      <main className="container mx-auto p-4 md:p-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
            AI YouTube Thumbnail Creator
          </h1>
          <p className="mt-3 text-lg text-gray-400 max-w-2xl mx-auto">
            Generate, edit, and analyze thumbnails with the power of Gemini.
          </p>
        </header>

        <div className="flex justify-center mb-8 border-b border-gray-700">
            <TabButton activeMode={mode} targetMode='generate' onClick={clearStateForModeChange}>
                <SparklesIcon className="w-5 h-5" />
                <span>Generate</span>
            </TabButton>
             <TabButton activeMode={mode} targetMode='edit' onClick={clearStateForModeChange}>
                <PencilIcon className="w-5 h-5" />
                <span>Magic Edit</span>
            </TabButton>
             <TabButton activeMode={mode} targetMode='analyze' onClick={clearStateForModeChange}>
                <SearchIcon className="w-5 h-5" />
                <span>Analyze</span>
            </TabButton>
        </div>
        
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
