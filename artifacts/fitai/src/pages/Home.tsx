import React, { useState } from "react";
import { UploadState } from "@/components/UploadState";
import { LoadingState } from "@/components/LoadingState";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { useAnalyzeImage, useHealthCheck } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

type AppState = "upload" | "loading" | "results";

export function Home() {
  const [appState, setAppState] = useState<AppState>("upload");
  const { toast } = useToast();
  const analyzeMutation = useAnalyzeImage();
  const { data: healthStatus } = useHealthCheck();

  const handleAnalyze = (file: File, height?: string, weight?: string) => {
    setAppState("loading");
    
    analyzeMutation.mutate(
      { data: { file, height, weight } },
      {
        onSuccess: () => {
          setAppState("results");
        },
        onError: (error) => {
          setAppState("upload");
          toast({
            variant: "destructive",
            title: "Analysis Failed",
            description: error?.detail || "We couldn't process your image. Please try another one.",
          });
        }
      }
    );
  };

  const handleStartOver = () => {
    analyzeMutation.reset();
    setAppState("upload");
  };

  return (
    <div className="min-h-[100dvh] w-full bg-background font-sans selection:bg-primary/20">
      {/* Premium Header */}
      <header className="w-full border-b border-border/40 bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 text-primary font-serif font-semibold text-xl tracking-tight">
            <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs italic">f</div>
            FitAI
          </div>
          {healthStatus && (
            <div className="flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-muted text-muted-foreground border border-border">
              <div className={`w-2 h-2 rounded-full ${healthStatus.status === 'ok' ? 'bg-green-500' : 'bg-red-500'}`} />
              System Online
            </div>
          )}
        </div>
      </header>

      <main className="w-full">
        {appState === "upload" && (
          <UploadState 
            onAnalyze={handleAnalyze} 
            isPending={analyzeMutation.isPending} 
          />
        )}
        
        {appState === "loading" && (
          <LoadingState />
        )}
        
        {appState === "results" && analyzeMutation.data && (
          <ResultsDashboard 
            result={analyzeMutation.data} 
            onStartOver={handleStartOver} 
          />
        )}
      </main>
    </div>
  );
}
