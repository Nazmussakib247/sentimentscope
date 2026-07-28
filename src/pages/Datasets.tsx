import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, FileText, Trash2, Eye, Sparkles, AlertTriangle, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { parseCSV } from "@/lib/csv";
import { detectLabelColumn } from "@/lib/training/trainer";
import { useDatasets, formatBytes, type StoredDataset } from "@/hooks/useDatasets";

function detectTextColumn(headers: string[]): number {
  const idx = headers.findIndex((h) => /text|review|comment|message|content|tweet|post|body/i.test(h));
  return idx >= 0 ? idx : 0;
}

export default function Datasets() {
  const { datasets, add, remove } = useDatasets();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const previewDs = datasets.find((d) => d.id === previewId);

  const processFile = async (file: File) => {
    setError(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      const msg = "Invalid file type. Please upload a .csv file.";
      setError(msg);
      toast.error(msg);
      return;
    }
    if (file.size === 0) {
      const msg = "The selected file is empty.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setUploading(true);
    try {
      const text = await file.text();
      const { headers, rows } = parseCSV(text);

      if (headers.length === 0 || rows.length === 0) {
        const msg = "CSV is empty or could not be parsed.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const textIdx = detectTextColumn(headers);
      const colName = headers[textIdx] || `column ${textIdx + 1}`;
      const labelIdx = detectLabelColumn(headers);
      const hasLabels = labelIdx >= 0 && labelIdx !== textIdx;

      // Keep labels aligned with the extracted texts so the training
      // pipeline can use the real label column later.
      const texts: string[] = [];
      const labels: (string | null)[] = [];
      for (const r of rows) {
        const t = (r[textIdx] || "").trim();
        if (!t) continue;
        texts.push(t);
        labels.push(hasLabels ? r[labelIdx] ?? null : null);
      }

      if (texts.length === 0) {
        const msg = `No usable text found in column "${colName}".`;
        setError(msg);
        toast.error(msg);
        return;
      }

      const ds: StoredDataset = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        rows: rows.length,
        cols: headers.length,
        size: file.size,
        date: new Date().toISOString(),
        status: "Ready",
        headers,
        textColumn: colName,
        textColumnIndex: textIdx,
        preview: rows.slice(0, 10),
        texts,
        labels: hasLabels ? labels : undefined,
      };

      add(ds);
      toast.success(`Uploaded "${file.name}" — ${rows.length.toLocaleString()} rows × ${headers.length} cols`);
      setPreviewId(ds.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to read file.";
      console.error("[Datasets] error:", err);
      setError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) processFile(f);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) processFile(f);
  };

  const handleDelete = (id: string, name: string) => {
    remove(id);
    if (previewId === id) setPreviewId(null);
    toast.success(`Deleted "${name}"`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="page-header">Datasets</h1>
          <p className="page-subtitle">Upload and manage your sentiment datasets</p>
        </div>
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="gradient-primary text-primary-foreground font-medium text-sm gap-2"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? "Uploading..." : "Upload CSV"}
        </Button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={onChange}
        className="hidden"
      />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card">
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          onDrop={onDrop}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${
            dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
          } ${uploading ? "opacity-60 pointer-events-none" : ""}`}
        >
          {uploading ? (
            <Loader2 className="h-10 w-10 text-primary mx-auto mb-3 animate-spin" />
          ) : (
            <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          )}
          <p className="text-sm font-medium text-foreground">
            {uploading ? "Processing your file..." : "Drop your CSV file here or click to browse"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Supports CSV up to 100MB. We auto-detect a text/review/comment column.
          </p>
        </div>
        {error && (
          <div className="mt-3 flex items-start gap-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/30">
            <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
            <p className="text-xs text-destructive">{error}</p>
          </div>
        )}
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="stat-card overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-foreground">Your Datasets</h3>
          <span className="text-xs text-muted-foreground">{datasets.length} total</span>
        </div>
        {datasets.length === 0 ? (
          <div className="text-center py-10 text-xs text-muted-foreground">
            No datasets yet. Upload a CSV to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Name</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Rows</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Columns</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Text Column</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Size</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Date</th>
                  <th className="text-left py-2.5 px-3 text-muted-foreground font-medium">Status</th>
                  <th className="text-right py-2.5 px-3 text-muted-foreground font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {datasets.map((ds) => (
                  <tr key={ds.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 text-primary" />
                        <span className="text-foreground font-medium">{ds.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground">{ds.rows.toLocaleString()}</td>
                    <td className="py-3 px-3 text-muted-foreground">{ds.cols}</td>
                    <td className="py-3 px-3 text-muted-foreground font-mono text-[11px]">{ds.textColumn}</td>
                    <td className="py-3 px-3 text-muted-foreground">{formatBytes(ds.size)}</td>
                    <td className="py-3 px-3 text-muted-foreground">{new Date(ds.date).toLocaleDateString()}</td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${ds.status === "Ready" ? "bg-success/20 text-success" : "bg-warning/20 text-warning"}`}>
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        {ds.status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => navigate(`/datasets/${ds.id}/analyze`)}
                          className="px-2 py-1 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-[11px] font-medium inline-flex items-center gap-1"
                          aria-label="Analyze"
                        >
                          <Sparkles className="h-3 w-3" /> Analyze
                        </button>
                        <button
                          onClick={() => setPreviewId(previewId === ds.id ? null : ds.id)}
                          className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                          aria-label="Preview"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(ds.id, ds.name)}
                          className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {previewDs && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="stat-card overflow-hidden">
          <h3 className="text-sm font-semibold text-foreground mb-4">
            Dataset Preview — {previewDs.name}
            <span className="ml-2 text-xs text-muted-foreground font-normal">
              (first {previewDs.preview.length} of {previewDs.rows.toLocaleString()})
            </span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-3 text-muted-foreground font-medium">#</th>
                  {previewDs.headers.map((h, i) => (
                    <th key={i} className={`text-left py-2 px-3 font-medium ${i === previewDs.textColumnIndex ? "text-primary" : "text-muted-foreground"}`}>
                      {h}
                      {i === previewDs.textColumnIndex && <span className="ml-1 text-[10px]">(text)</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewDs.preview.map((row, ri) => (
                  <tr key={ri} className="border-b border-border/50">
                    <td className="py-2 px-3 text-muted-foreground">{ri + 1}</td>
                    {previewDs.headers.map((_, ci) => (
                      <td key={ci} className="py-2 px-3 text-foreground max-w-md truncate" title={row[ci] || ""}>
                        {row[ci] || ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
