import { useState } from "react";
import { AlertCircle, ImageOff, Loader2, Send, ShoppingBag, Star } from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { ResultDisplay } from "@/components/ResultDisplay";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { detectReview, getApiErrorMessage, type DetectionResult } from "@/lib/api";
import { toast } from "sonner";

interface Product {
  id: number;
  title: string;
  category: string;
  price: string;
  image: string;
  description: string;
}

const products: Product[] = [
  { id: 1, title: "Wireless Headphones Pro", category: "Electronics", price: "$149.99", image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&h=560&fit=crop", description: "Premium wireless headphones with noise cancellation." },
  { id: 2, title: "Classic Leather Jacket", category: "Fashion", price: "$299.99", image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&h=560&fit=crop", description: "Genuine leather jacket with modern slim fit." },
  { id: 3, title: "Organic Green Tea Set", category: "Food & Beverage", price: "$34.99", image: "https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=800&h=560&fit=crop", description: "Hand-picked organic green tea from Japan." },
  { id: 4, title: "Smart Watch Ultra", category: "Electronics", price: "$399.99", image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&h=560&fit=crop", description: "Advanced smartwatch with health monitoring." },
  { id: 5, title: "Running Shoes Elite", category: "Fashion", price: "$179.99", image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&h=560&fit=crop", description: "Ultra-lightweight performance running shoes." },
  { id: 6, title: "Artisan Coffee Beans", category: "Food & Beverage", price: "$24.99", image: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&h=560&fit=crop", description: "Single-origin specialty roasted coffee beans." },
];

function ProductCard({ product }: { product: Product }) {
  const [review, setReview] = useState("");
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!review.trim()) {
      const message = "Please write a review first.";
      setErrorMessage(message);
      toast.error(message);
      return;
    }
    setLoading(true);
    setErrorMessage("");
    try {
      setResult(await detectReview(review.trim(), product.category));
    } catch (error) {
      const message = getApiErrorMessage(error, "Review analysis could not connect to the local API.");
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <article className="glass-card flex min-w-0 flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
        {!imageFailed ? <img src={product.image} alt={product.title} className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]" loading="lazy" onError={() => setImageFailed(true)} /> : <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground"><ImageOff className="h-7 w-7" /><span className="text-xs">Product image unavailable</span></div>}
        <span className="absolute left-3 top-3 rounded-full border border-white/70 bg-white/90 px-2.5 py-1 text-xs font-medium text-foreground shadow-sm">{product.category}</span>
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold leading-6">{product.title}</h2>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{product.price}</span>
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{product.description}</p>
        <div className="mt-4 flex flex-1 items-end">
          <Button type="button" variant="outline" className="w-full" onClick={() => { setExpanded((current) => !current); setErrorMessage(""); }}>
            {expanded ? "Close review analysis" : "Analyze a review"}
          </Button>
        </div>

        {expanded && (
          <form onSubmit={handleSubmit} className="mt-4 border-t border-border pt-4">
            <label htmlFor={`demo-review-${product.id}`} className="text-sm font-medium">Review text</label>
            <Textarea
              id={`demo-review-${product.id}`}
              maxLength={10000}
              placeholder="Write a review to analyze..."
              value={review}
              onChange={(event) => { setReview(event.target.value); setResult(null); setErrorMessage(""); }}
              className="mt-2 min-h-28 resize-y bg-background text-sm"
            />
            <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>Analyzed through ReviewRisk</span><span>{review.length}/10000</span></div>
            {errorMessage && <p role="alert" className="mt-3 flex gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-xs leading-5 text-destructive"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMessage}</p>}
            <Button type="submit" disabled={loading} size="sm" className="mt-3 w-full gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {loading ? "Analyzing…" : "Submit & Detect"}
            </Button>
            {loading && <p role="status" className="mt-2 text-center text-xs text-muted-foreground">Sending text to the local ReviewRisk API…</p>}
            {result && <ResultDisplay result={result} />}
          </form>
        )}
      </div>
    </article>
  );
}

export default function DemoShopPage() {
  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />
      <main className="page-content">
        <PageHeader eyebrow="Interactive example" title="Demo Shop" description="Choose an existing demo product and submit review text to the same ReviewRisk analysis endpoint." actions={<span className="status-badge border-border bg-card text-muted-foreground"><ShoppingBag className="h-3.5 w-3.5" />{products.length} demo products</span>} />
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-border bg-secondary/50 px-3.5 py-3 text-xs leading-5 text-muted-foreground"><Star className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Product descriptions and images are for the demo catalogue. Review analysis uses the text you submit; the catalogue does not provide verified customer ratings.</div>
        <section aria-label="Demo products" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </section>
      </main>
    </div>
  );
}
