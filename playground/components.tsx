import {
  useEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { Check, Copy, FlaskConical } from "lucide-react";
import { cn } from "dropkit-react";

const TOKEN_PATTERN =
  /(\/\/.*$)|(`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(import|from|export|const|let|async|await|return|function|true|false|null|undefined|new|type|interface|extends|default)\b|\b([A-Z][A-Za-z0-9_]*)\b|\b(\d+(?:\.\d+)?)\b/g;

function highlightLine(line: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) parts.push(line.slice(lastIndex, index));

    const [text, comment, string, keyword, component, number] = match;
    let tone = "text-slate-300";
    if (comment) tone = "text-slate-500 italic";
    else if (string) tone = "text-emerald-300";
    else if (keyword) tone = "text-violet-300";
    else if (component) tone = "text-sky-300";
    else if (number) tone = "text-amber-300";

    parts.push(
      <span key={`${index}-${parts.length}`} className={tone}>
        {text}
      </span>
    );
    lastIndex = index + text.length;
  }

  if (lastIndex < line.length) parts.push(line.slice(lastIndex));
  return parts;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection-based fallback for restricted contexts.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = typeof document.execCommand === "function" && document.execCommand("copy");
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}

export interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
  iconOnly?: boolean;
}

export function CopyButton({
  text,
  label = "Copy",
  className,
  iconOnly = false
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const handleCopy = async () => {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      onClick={() => {
        void handleCopy();
      }}
      aria-label={iconOnly ? (copied ? "Copied" : label) : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none",
        copied
          ? "text-emerald-300"
          : "text-slate-400 hover:bg-white/10 hover:text-slate-100",
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {!iconOnly && <span aria-live="polite">{copied ? "Copied" : label}</span>}
    </button>
  );
}

export interface CodeBlockProps {
  code: string;
  title?: string;
  className?: string;
}

/** A small dependency-free syntax-highlighted code panel used by the docs UI. */
export function CodeBlock({
  code,
  title = "example.tsx",
  className
}: CodeBlockProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220] text-slate-200 shadow-soft",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="h-2 w-2 rounded-full bg-slate-600" />
            <span className="h-2 w-2 rounded-full bg-slate-700" />
            <span className="h-2 w-2 rounded-full bg-slate-700" />
          </span>
          <span className="truncate font-mono text-[11px] text-slate-400">{title}</span>
        </div>
        <CopyButton text={code} label="Copy code" className="shrink-0" />
      </div>
      <pre className="overflow-x-auto p-4 text-[12px] leading-6 sm:text-[12.5px]">
        <code className="font-mono">
          {code.split("\n").map((line, index) => (
            <div key={index} className="min-h-[1.5rem] whitespace-pre">
              {highlightLine(line)}
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-slate-950 text-white shadow-sm dark:bg-white dark:text-slate-950",
        className
      )}
      aria-hidden="true"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3.5v10.25m0 0 4-4m-4 4-4-4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M4.75 15.5v2.25a2.25 2.25 0 0 0 2.25 2.25h10a2.25 2.25 0 0 0 2.25-2.25V15.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function ExamplePanel({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-3 shadow-soft sm:p-4",
        className
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1.5">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
          <FlaskConical
            className="h-3.5 w-3.5 text-[hsl(var(--brand))]"
            aria-hidden="true"
          />
          Demo upload · simulated
        </span>
        <span className="text-[11px] text-muted-foreground">
          No network request is made
        </span>
      </div>
      {children}
    </div>
  );
}

export interface ExampleSectionProps {
  id: string;
  number: string;
  title: string;
  description: ReactNode;
  hints?: string[];
  children: ReactNode;
}

export function ExampleSection({
  id,
  number,
  title,
  description,
  hints,
  children
}: ExampleSectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="scroll-mt-24 border-t border-border/80 py-11 first:border-t-0 first:pt-1 xl:grid xl:grid-cols-[minmax(0,0.72fr)_minmax(0,1.38fr)] xl:gap-10"
    >
      <div className="mb-6 min-w-0 xl:mb-0">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[hsl(var(--brand-soft))] px-2 font-mono text-[11px] font-semibold text-[hsl(var(--brand))]">
            {number}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Example {number}
          </span>
        </div>
        <h2
          id={headingId}
          className="mt-4 text-balance text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-[28px] sm:leading-[1.2]"
        >
          {title}
        </h2>
        <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
          {description}
        </p>
        {hints && hints.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {hints.map((hint) => (
              <code
                key={hint}
                className="max-w-full break-words rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-[10.5px] leading-4 text-muted-foreground"
              >
                {hint}
              </code>
            ))}
          </div>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
