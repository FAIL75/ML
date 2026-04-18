import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

const LOADING_STEPS = [
  "Removing Background...",
  "Running Pose Detection...",
  "Analyzing Body Shape...",
  "Generating Fashion Rules...",
  "Preparing Your Style Results..."
];

export function LoadingState() {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-2xl mx-auto px-4 py-12 animate-in fade-in zoom-in duration-700">
      <div className="relative flex items-center justify-center w-32 h-32 mb-12">
        <div className="absolute inset-0 border-4 border-primary/20 rounded-full animate-[spin_3s_linear_infinite]" />
        <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-[spin_1.5s_linear_infinite]" />
        <Loader2 className="w-10 h-10 text-primary animate-pulse" />
      </div>
      
      <div className="h-12 overflow-hidden flex items-center justify-center">
        {LOADING_STEPS.map((step, index) => (
          <div
            key={step}
            className={`text-xl md:text-2xl font-serif text-foreground transition-all duration-500 absolute ${
              index === currentStepIndex
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-8"
            }`}
            data-testid={`loading-step-${index}`}
          >
            {step}
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground animate-pulse">This may take a few moments</p>
    </div>
  );
}
