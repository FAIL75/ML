import React, { useState, useRef, useEffect } from "react";
import { Send, User, Sparkles, RefreshCw, Scissors, Palette, Type, Diamond, Footprints, Layers, ImageIcon, Download, Loader2 } from "lucide-react";
import { AnalysisResult } from "@workspace/api-client-react";
import { useSendChatMessage } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";

interface ResultsDashboardProps {
  result: AnalysisResult;
  onStartOver: () => void;
}

export function ResultsDashboard({ result, onStartOver }: ResultsDashboardProps) {
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([
    { role: "assistant", text: "Hello! I'm your AI stylist. Based on your analysis, how can I help you put together an outfit today?" }
  ]);
  const [input, setInput] = useState("");
  const chatScrollRef = useRef<HTMLDivElement>(null);
  
  const sendChatMessage = useSendChatMessage();

  const handleSendMessage = () => {
    if (!input.trim() || sendChatMessage.isPending) return;
    
    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setInput("");
    
    sendChatMessage.mutate(
      { data: { message: userMsg, context: { metrics: result.metrics, recommendations: result.recommendations } as any } },
      {
        onSuccess: (data) => {
          setMessages(prev => [...prev, { role: "assistant", text: data.reply }]);
        },
        onError: () => {
          setMessages(prev => [...prev, { role: "assistant", text: "I'm sorry, I had trouble processing that request. Please try again." }]);
        }
      }
    );
  };

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 animate-in fade-in duration-700">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-serif text-foreground">Your Style Profile</h2>
          <p className="text-muted-foreground mt-2">Precision analysis complete.</p>
        </div>
        <Button variant="outline" onClick={onStartOver} data-testid="button-start-over">
          <RefreshCw className="w-4 h-4 mr-2" /> Start Over
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Image & Metrics */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-card rounded-2xl overflow-hidden border border-card-border p-4 shadow-sm">
            <div className="aspect-[3/4] relative bg-muted/30 rounded-xl overflow-hidden border border-border">
              {result.processed_image_url ? (
                <img 
                  src={result.processed_image_url} 
                  alt="Processed" 
                  className="w-full h-full object-contain"
                  data-testid="image-processed"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  No Image Available
                </div>
              )}
            </div>
          </div>

          <div className="bg-card rounded-2xl border border-card-border p-6 shadow-sm">
            <h3 className="font-serif text-xl mb-4 flex items-center gap-2">
              <Scissors className="w-5 h-5 text-primary" /> Body Metrics
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <MetricItem label="Body Shape" value={result.metrics.body_shape} />
              <MetricItem label="Skin Tone" value={result.metrics.skin_tone} />
              <MetricItem label="Undertone" value={result.metrics.undertone} />
              <MetricItem label="Hair Color" value={result.metrics.hair_color} />
              <MetricItem label="Eye Color" value={result.metrics.eye_color} />
              <MetricItem label="Torso" value={result.metrics.torso_length} />
            </div>
          </div>
        </div>

        {/* Right Column: Recommendations & Chat */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card rounded-2xl border border-card-border p-6 shadow-sm">
            <h3 className="font-serif text-xl mb-6 flex items-center gap-2">
              <Palette className="w-5 h-5 text-primary" /> Fashion Recommendations
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <RecommendationCard title="Recommended Colors" content={result.recommendations.recommended_colors} icon={<Palette className="w-4 h-4" />} />
              <RecommendationCard title="Colors to Avoid" content={result.recommendations.avoid_colors} icon={<Palette className="w-4 h-4" />} destructive />
              <RecommendationCard title="Fitting Style" content={result.recommendations.fitting_style} icon={<Scissors className="w-4 h-4" />} />
              <RecommendationCard title="Materials" content={result.recommendations.materials} icon={<Layers className="w-4 h-4" />} />
              <RecommendationCard title="Patterns" content={result.recommendations.patterns} icon={<Type className="w-4 h-4" />} />
              <RecommendationCard title="Jewelry & Metals" content={result.recommendations.jewelry_metal} icon={<Diamond className="w-4 h-4" />} />
              <RecommendationCard title="Shoes" content={result.recommendations.shoes} icon={<Footprints className="w-4 h-4" />} />
              <RecommendationCard title="Fabric Nature" content={result.recommendations.fabric_nature} icon={<Layers className="w-4 h-4" />} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6 pt-6 border-t border-border">
              <div className="bg-primary/5 rounded-xl p-5 border border-primary/20">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-primary mb-2">Do Exaggerate</h4>
                <p className="text-sm text-foreground leading-relaxed">{result.recommendations.do_exaggerate}</p>
              </div>
              <div className="bg-destructive/5 rounded-xl p-5 border border-destructive/20">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-destructive mb-2">Don't Exaggerate</h4>
                <p className="text-sm text-foreground leading-relaxed">{result.recommendations.dont_exaggerate}</p>
              </div>
            </div>
          </div>

          {/* Virtual Try-On */}
          <VirtualTryOn result={result} />

          {/* AI Chat Assistant */}
          <div className="bg-card rounded-2xl border border-card-border shadow-sm flex flex-col h-[400px]">
            <div className="p-4 border-b border-border bg-muted/20">
              <h3 className="font-serif text-lg flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> AI Styling Assistant
              </h3>
            </div>
            
            <div 
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4"
            >
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground'}`}>
                    {msg.role === 'user' ? <User className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>
                  <div className={`max-w-[80%] p-3 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-secondary text-secondary-foreground rounded-tr-sm' : 'bg-muted text-foreground rounded-tl-sm'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {sendChatMessage.isPending && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="p-4 rounded-2xl bg-muted text-foreground rounded-tl-sm flex gap-1 items-center">
                    <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" />
                    <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "0.15s" }} />
                    <div className="w-1.5 h-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: "0.3s" }} />
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-border">
              <form 
                onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
                className="flex gap-2"
              >
                <Input 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask for outfit ideas..."
                  className="flex-1"
                  disabled={sendChatMessage.isPending}
                  data-testid="input-chat"
                />
                <Button type="submit" disabled={!input.trim() || sendChatMessage.isPending} data-testid="button-send-chat">
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VirtualTryOn({ result }: { result: AnalysisResult }) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = result.tryon_image_url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  };

  return (
    <div className="bg-card rounded-2xl border border-card-border shadow-sm overflow-hidden" data-testid="section-virtual-tryon">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 flex items-center justify-between border-b border-border/60">
        <div>
          <h3 className="font-serif text-xl flex items-center gap-2 text-foreground">
            <Sparkles className="w-5 h-5 text-primary" /> Visualize Your Fit
          </h3>
          <p className="text-xs text-muted-foreground mt-1">AI-generated look based on your style profile</p>
        </div>
        {imgLoaded && (
          <Button variant="outline" size="sm" onClick={handleDownload} data-testid="button-download-tryon">
            <Download className="w-3.5 h-3.5 mr-1.5" /> Save
          </Button>
        )}
      </div>

      <div className="p-6 space-y-5">
        {/* Image area — browser fetches from Pollinations.ai */}
        <div className="relative rounded-2xl overflow-hidden border border-border shadow-lg bg-muted/20" style={{ minHeight: "320px" }}>
          {/* Loading spinner shown while image is being fetched */}
          {!imgLoaded && !imgError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted/20 z-10">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground font-medium">Generating your custom virtual try-on...</p>
            </div>
          )}

          {/* Error state */}
          {imgError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted/20 z-10">
              <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">Image could not be loaded. Please try again.</p>
            </div>
          )}

          {/* The actual image — src is a Pollinations.ai URL, browser loads it */}
          <img
            src={result.tryon_image_url}
            alt="AI-generated virtual try-on outfit based on your style profile"
            className={`w-full object-cover transition-opacity duration-700 ${imgLoaded ? "opacity-100" : "opacity-0"}`}
            style={{ maxHeight: "520px", objectPosition: "top" }}
            onLoad={() => setImgLoaded(true)}
            onError={() => { setImgError(true); setImgLoaded(false); }}
            data-testid="image-virtual-tryon"
          />

          {/* Gradient overlay at bottom once loaded */}
          {imgLoaded && (
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-card/60 to-transparent pointer-events-none" />
          )}
        </div>

        {/* Prompt quote */}
        <div className="bg-muted/30 rounded-xl border border-border/60 px-5 py-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2 font-medium">Generated from this prompt</p>
          <p className="text-sm text-foreground/80 leading-relaxed italic font-serif">
            "{result.visualization_prompt}"
          </p>
        </div>
      </div>
    </div>
  );
}

function MetricItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col p-3 bg-muted/30 rounded-xl border border-border/50">
      <span className="text-xs uppercase tracking-wider text-muted-foreground mb-1">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function RecommendationCard({ title, content, icon, destructive }: { title: string; content: string; icon: React.ReactNode; destructive?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <h4 className={`text-sm font-semibold uppercase tracking-wider flex items-center gap-2 ${destructive ? 'text-destructive' : 'text-foreground'}`}>
        {icon} {title}
      </h4>
      <p className="text-sm text-muted-foreground leading-relaxed">{content}</p>
    </div>
  );
}
