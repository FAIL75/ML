import React, { useState } from "react";
import { Upload, Image as ImageIcon, Ruler, Weight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UploadStateProps {
  onAnalyze: (file: File, height?: string, weight?: string) => void;
  isPending: boolean;
}

export function UploadState({ onAnalyze, isPending }: UploadStateProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (selectedFile: File | null) => {
    if (selectedFile) {
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-12 space-y-4">
        <h1 className="text-5xl md:text-6xl font-serif text-foreground tracking-tight">
          Discover Your Perfect Fit with AI
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto font-light">
          Personalized AI fashion recommendations based on your body shape, skin tone & more.
        </p>
      </div>

      <div className="w-full max-w-md bg-card border border-card-border rounded-2xl p-8 shadow-sm">
        <div
          data-testid="upload-zone"
          className={`relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-colors ${
            isDragging
              ? "border-primary bg-primary/5"
              : preview
              ? "border-transparent bg-transparent"
              : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {preview ? (
            <div className="relative w-full h-full rounded-xl overflow-hidden group">
              <img src={preview} alt="Preview" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Button variant="secondary" onClick={() => { setFile(null); setPreview(null); }}>
                  Change Image
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Upload className="w-8 h-8 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground mb-1">Drag & drop your photo</p>
              <p className="text-xs text-muted-foreground mb-4">Supports JPG, PNG (Max 5MB)</p>
              <Input
                id="picture"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                data-testid="input-file"
              />
              <Button asChild variant="outline" size="sm">
                <Label htmlFor="picture" className="cursor-pointer">
                  Browse Files
                </Label>
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mt-8">
          <div className="space-y-2">
            <Label htmlFor="height" className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <Ruler className="w-3 h-3" /> Height (Optional)
            </Label>
            <Input
              id="height"
              placeholder="e.g. 5ft 6in"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              className="bg-background"
              data-testid="input-height"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="weight" className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
              <Weight className="w-3 h-3" /> Weight (Optional)
            </Label>
            <Input
              id="weight"
              placeholder="e.g. 140 lbs"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="bg-background"
              data-testid="input-weight"
            />
          </div>
        </div>

        <div className="mt-8">
          <Button
            className="w-full h-12 text-base font-medium rounded-xl"
            size="lg"
            onClick={() => file && onAnalyze(file, height, weight)}
            disabled={!file || isPending}
            data-testid="button-analyze"
          >
            {isPending ? "Analyzing..." : "Analyze My Style"}
          </Button>
        </div>
      </div>
    </div>
  );
}
