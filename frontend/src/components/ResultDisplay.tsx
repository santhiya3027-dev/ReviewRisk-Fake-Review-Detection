import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { DetectionResult } from "@/lib/api";

interface Props {
  result: DetectionResult;
  
  
}

export function ResultDisplay({ result }: Props) {
  const isFake = result.authenticity === "Likely Fake";
  const isUncertain = result.authenticity === "Suspicious";
  const data = [
    { name: "Computer Generated (CG)", value: +(result.fake_probability * 100).toFixed(1) },
    { name: "Original Review (OR)", value: +(result.genuine_probability * 100).toFixed(1) },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-card p-6 mt-6"
    >
      <div className="flex flex-col md:flex-row items-center md:items-start gap-6 flex-wrap">
        {/* Badge */}
        <div className="flex flex-col items-center gap-3">
          <div className={`rounded-full p-4 ${isFake ? "bg-destructive/10" : isUncertain ? "bg-yellow-500/10" : "bg-success/10"}`}>
            {isFake || isUncertain ? (
              <ShieldAlert className="h-8 w-8 text-destructive" />
            ) : (
              <ShieldCheck className="h-8 w-8 text-success" />
            )}
          </div>
          <div className="text-center">
            <p className={`text-lg font-bold ${isFake ? "text-destructive" : isUncertain ? "text-yellow-500" : "text-success"}`}>
              {result.authenticity}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Corpus class: {result.dataset_label} · {result.dataset_label_meaning}</p>
          </div>
        </div>

        {/* Chart */}
        <div className="w-full max-w-[200px] h-[200px]">
          <ResponsiveContainer>
            <PieChart>
              <Pie
                data={data}
                isAnimationActive={true}
                animationDuration={900}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={4}
                dataKey="value"
                strokeWidth={0}
              >
                <Cell fill="hsl(0, 72%, 51%)" />
                <Cell fill="hsl(142, 71%, 45%)" />
              </Pie>
              <Tooltip
                contentStyle={{
                  background: "hsl(225, 14%, 10%)",
                  border: "1px solid hsl(225, 12%, 16%)",
                  borderRadius: "8px",
                  color: "hsl(210, 20%, 92%)",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Stats */}
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-destructive" />
            <span className="text-muted-foreground">Computer-generated probability:</span>
            <span className="font-mono font-semibold">{(result.fake_probability * 100).toFixed(1)}%</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-3 w-3 rounded-full bg-success" />
            <span className="text-muted-foreground">Original-review probability:</span>
            <span className="font-mono font-semibold">{(result.genuine_probability * 100).toFixed(1)}%</span>
          </div>
        </div>
        {/* Independent risk and model confidence */}
        <div className="w-full mt-4">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>Risk score (CG probability)</span>
            <span className="font-semibold">{result.risk_score}/100</span>
          </div>

          <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className={`h-full ${
                result.risk_score > 70
                  ? "bg-destructive"
                  : result.risk_score > 40
                  ? "bg-yellow-500"
                  : "bg-success"
            }`}
            style={{ width: `${result.risk_score}%` }}
          />
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Model confidence: <strong>{result.confidence_percentage}%</strong> · Sentiment: <strong>{result.sentiment}</strong> ({result.sentiment_score})</p>
      {result.classifier && <p className="text-xs text-muted-foreground">Classifier: {result.classifier}</p>}
      {result.model_version && <p className="text-xs text-muted-foreground">Model version: {result.model_version}</p>}
      <p className="text-sm text-muted-foreground">{result.duplicate_similarity === 1 ? "Exact normalized text match in analysis history." : "No exact normalized text match in analysis history."} (duplicate check does not decide authenticity)</p>
      {/* AI Explanation */}
      <div className="mt-4 text-xs text-muted-foreground w-full">
        <p className="font-semibold text-foreground mb-2">AI Analysis</p>

        <ul className="list-disc list-inside space-y-1">
          {(result.heuristic_explanations ?? result.explanations).map((explanation) => <li key={explanation}>{explanation}</li>)}
        </ul>
        {(result.heuristic_explanations ?? result.explanations).length > 0 && <p className="mt-2 font-medium">Heuristic observations (rule based, not model feature weights)</p>}
        {result.model_explanation?.available && <div className="mt-4 rounded-md border border-border p-3">
          <p className="font-semibold text-foreground">Linear SVM term contributions</p>
          <p className="mt-1">{result.model_explanation.note}</p>
          <p className="mt-2 font-medium">Toward CG (Computer Generated)</p>
          <ul>{result.model_explanation.toward_cg?.map((item) => <li key={`cg-${item.term}`}>{item.term}: {item.raw_margin_contribution.toFixed(4)} raw margin</li>)}</ul>
          <p className="mt-2 font-medium">Toward OR (Original Review)</p>
          <ul>{result.model_explanation.toward_or?.map((item) => <li key={`or-${item.term}`}>{item.term}: +{item.raw_margin_contribution.toFixed(4)} raw margin</li>)}</ul>
          <p className="mt-2">Averaged raw LinearSVC contributions across calibration folds. These are separate from calibrated class probabilities.</p>
        </div>}
        <p className="mt-3">{result.interpretation_note}</p>
        <p className="mt-2">Sentiment is analyzed independently and does not determine review authenticity.</p>
      </div>
      </div>
    </motion.div>
  );
}
