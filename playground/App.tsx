import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  Code2,
  FlaskConical,
  Layers,
  Menu,
  Moon,
  Package,
  ShieldCheck,
  Sun,
  X
} from "lucide-react";
import { cn } from "dropkit-react";
import {
  BrandMark,
  CodeBlock,
  CopyButton,
  ExamplePanel,
  ExampleSection
} from "./components";
import { CustomQueueExample } from "./examples/CustomQueueExample";
import { DropLabExample } from "./examples/DropLabExample";
import {
  ImagesExample,
  MaxCountExample,
  MultipleFilesExample,
  PdfExample,
  ProgressExample,
  RetryExample,
  SingleFileExample,
  SizeRulesExample
} from "./examples/SimpleExamples";

const INSTALL_COMMAND = "npm install dropkit-react";
const THEME_STORAGE_KEY = "dropkit-playground-theme";

const HERO_CODE = [
  'import { FileUploader } from "dropkit-react";',
  "",
  "export function SingleUpload() {",
  "  return (",
  "    <FileUploader",
  "      multiple={false}",
  '      accept=".pdf,.png,.jpg"',
  "      maxSize={10 * 1024 * 1024}",
  "      onUpload={async (file, context) => {",
  "        // Use createXhrUpload() for real progress.",
  "        return uploadToYourApi(file, context);",
  "      }}",
  "    />",
  "  );",
  "}"
].join("\n");

function InlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.84em] text-foreground ring-1 ring-inset ring-border">
      {children}
    </code>
  );
}

interface ExampleItem {
  id: string;
  number: string;
  navLabel: string;
  title: string;
  description: ReactNode;
  hints: string[];
  content: ReactNode;
}

const EXAMPLES: ExampleItem[] = [
  {
    id: "single-file",
    number: "01",
    navLabel: "Single file",
    title: "One file, zero ceremony.",
    description: (
      <>
        Turn off multi-select and Dropkit rejects a second pick with a plain-language
        reason. Remove the first file to replace it.
      </>
    ),
    hints: ["multiple={false}", 'accept=".pdf,.png,.jpg,.txt,.zip"', "maxSize={10 * 1024 * 1024}"],
    content: <SingleFileExample />
  },
  {
    id: "multiple-files",
    number: "02",
    navLabel: "Multiple files",
    title: "A queue that keeps up.",
    description: (
      <>
        Every selected file gets its own row, status, and progress. Two uploads run
        at once, with the rest waiting their turn in a bounded queue.
      </>
    ),
    hints: ["multiple", "maxFiles={5}", "concurrency={2}"],
    content: <MultipleFilesExample />
  },
  {
    id: "images-only",
    number: "03",
    navLabel: "Images only",
    title: "Image-only, with previews.",
    description: (
      <>
        Only images make it through. Accepted image files get a thumbnail and an
        accessible full-size preview; preview object URLs are revoked when removed.
      </>
    ),
    hints: ["accept={{ 'image/*': ['.png', '.jpg', '.jpeg', '.webp', '.gif'] }}", "maxFiles={6}"],
    content: <ImagesExample />
  },
  {
    id: "pdf-upload",
    number: "04",
    navLabel: "PDF documents",
    title: "A focused document drop.",
    description: (
      <>
        A drop target tuned for PDFs. Anything else is rejected before it reaches the
        queue, with the reason shown right beside the drop area.
      </>
    ),
    hints: ["accept={{ 'application/pdf': ['.pdf'] }}", "maxFiles={3}", "maxSize={20 * 1024 * 1024}"],
    content: <PdfExample />
  },
  {
    id: "size-rules",
    number: "05",
    navLabel: "Size rules",
    title: "Too small. Too large. Just right.",
    description: (
      <>
        Try a tiny note or anything over 2 MB. Files outside the 10 KB to 2 MB range
        stay out of the queue, and the exact rule is shown inline.
      </>
    ),
    hints: ["minSize={10 * 1024}", "maxSize={2 * 1024 * 1024}"],
    content: <SizeRulesExample />
  },
  {
    id: "file-count",
    number: "06",
    navLabel: "File count",
    title: "Three is the limit.",
    description: (
      <>
        Select more than three files at once. The first three enter the queue and the
        rest come back in <InlineCode>rejectedFiles</InlineCode> with a clear reason.
      </>
    ),
    hints: ["maxFiles={3}", "onFilesAdded"],
    content: <MaxCountExample />
  },
  {
    id: "upload-progress",
    number: "07",
    navLabel: "Upload progress",
    title: "Progress you can trust.",
    description: (
      <>
        This demo handler advances <InlineCode>onProgress</InlineCode> on a timer to
        imitate a transfer. In production, <InlineCode>createXhrUpload</InlineCode>{" "}
        reports actual <InlineCode>xhr.upload</InlineCode> progress through the same
        callback.
      </>
    ),
    hints: ["UploadButton", "UploadProgress", "createXhrUpload({ url, headers })"],
    content: <ProgressExample />
  },
  {
    id: "retry-lab",
    number: "08",
    navLabel: "Retry lab",
    title: "Failure is not a dead end.",
    description: (
      <>
        Every file&apos;s first attempt in this lab is set up to fail. Retry one row,
        or use <InlineCode>Retry failed</InlineCode> to try the whole set again. Second
        attempts succeed.
      </>
    ),
    hints: ["retryFile(id)", "retryFailed()", "AbortSignal"],
    content: <RetryExample />
  },
  {
    id: "custom-queue",
    number: "09",
    navLabel: "Custom queue",
    title: "Your interface. Dropkit's engine.",
    description: (
      <>
        This inbox is assembled from <InlineCode>useDropkit</InlineCode>,{" "}
        <InlineCode>Dropzone</InlineCode>, <InlineCode>Progress</InlineCode>, and{" "}
        <InlineCode>Button</InlineCode> — no <InlineCode>FileUploader</InlineCode>. It
        shares the same queue, validation, retry, and cancellation engine.
      </>
    ),
    hints: ["useDropkit()", "Dropzone", "Progress", "File items from your own state"],
    content: <CustomQueueExample />
  },
  {
    id: "drop-lab",
    number: "10",
    navLabel: "Drop lab",
    title: "Bring your own drop surface.",
    description: (
      <>
        <InlineCode>useDropzone</InlineCode> supplies drag state, keyboard handling,
        and the hidden file input. Compose the root props with your own handlers to
        build a drop target that behaves exactly how you want.
      </>
    ),
    hints: ["useDropzone({ onDrop })", "getRootProps()", "getInputProps()", "isDragActive"],
    content: <DropLabExample />
  }
];

function ThemeToggle({
  theme,
  onToggle
}: {
  theme: "light" | "dark";
  onToggle: () => void;
}) {
  const nextTheme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </button>
  );
}

function Sidebar({
  activeId,
  theme,
  onToggleTheme
}: {
  activeId: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
}) {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-card lg:flex">
      <div className="flex h-[72px] shrink-0 items-center justify-between gap-2 border-b border-border px-5">
        <a
          href="#top"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          aria-label="Dropkit home"
        >
          <BrandMark />
          <span className="text-[17px] font-semibold tracking-[-0.025em] text-foreground">
            Dropkit
          </span>
          <span className="ml-0.5 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[10px] leading-4 text-muted-foreground">
            v0.1.0
          </span>
        </a>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <nav
        aria-label="Playground sections"
        className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-5"
      >
        <a
          href="#top"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
            activeId === "top"
              ? "bg-[hsl(var(--brand-soft))] text-[hsl(var(--brand))]"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Code2 className="h-4 w-4" aria-hidden="true" />
          Overview
        </a>

        <p className="mb-2 mt-7 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
          Examples
        </p>
        <ul className="space-y-0.5">
          {EXAMPLES.map((example) => {
            const active = activeId === example.id;
            return (
              <li key={example.id}>
                <a
                  href={`#${example.id}`}
                  aria-current={active ? "location" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    active
                      ? "bg-[hsl(var(--brand-soft))] font-medium text-[hsl(var(--brand))]"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "w-5 shrink-0 font-mono text-[10px] tabular-nums",
                      active ? "text-[hsl(var(--brand))]" : "text-muted-foreground/70"
                    )}
                  >
                    {example.number}
                  </span>
                  {example.navLabel}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="m-3 mt-0 rounded-xl border border-border bg-muted/30 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            npm package
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">v0.1.0</span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5 py-2 shadow-sm">
          <code className="truncate font-mono text-[10.5px] text-foreground">
            npm i dropkit-react
          </code>
          <CopyButton
            text={INSTALL_COMMAND}
            label="Copy install command"
            iconOnly
            className="-mr-1 shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground"
          />
        </div>
        <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
          React 18+ · TypeScript · CSS included
        </p>
      </div>
    </aside>
  );
}

function MobileHeader({
  theme,
  onToggleTheme,
  activeId
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  activeId: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background lg:hidden">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        <a
          href="#top"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          aria-label="Dropkit home"
        >
          <BrandMark className="h-7 w-7 rounded-lg" />
          <span className="text-base font-semibold tracking-[-0.025em] text-foreground">
            Dropkit
          </span>
        </a>
        <div className="flex items-center gap-1.5">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
            aria-expanded={menuOpen}
            aria-controls="mobile-examples"
            aria-label={menuOpen ? "Close examples menu" : "Open examples menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            Examples
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-examples"
          aria-label="Example sections"
          className="max-h-[70vh] overflow-y-auto border-t border-border bg-card px-4 py-3 sm:px-6"
        >
          <ul className="grid grid-cols-1 gap-0.5 min-[420px]:grid-cols-2">
            {EXAMPLES.map((example) => {
              const active = activeId === example.id;
              return (
                <li key={example.id}>
                  <a
                    href={`#${example.id}`}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "location" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                      active
                        ? "bg-[hsl(var(--brand-soft))] font-medium text-[hsl(var(--brand))]"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span className="font-mono text-[10px] tabular-nums">{example.number}</span>
                    {example.navLabel}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}

function Hero() {
  const features = [
    "Drag & drop + file picker",
    "Real XHR progress",
    "Retry + cancellation",
    "Keyboard accessible"
  ];

  return (
    <section className="relative isolate overflow-hidden pb-2 pt-9 sm:pt-12 lg:pt-16">
      <div
        className="hero-grid pointer-events-none absolute -left-10 -right-10 -top-20 bottom-0 -z-10 opacity-80"
        aria-hidden="true"
      />
      <div className="grid items-center gap-10 xl:grid-cols-[minmax(0,1.03fr)_minmax(0,0.97fr)] xl:gap-12">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-[11.5px] font-medium text-muted-foreground shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            v0.1.0 · React 18+ · TypeScript
          </div>
          <h1 className="mt-6 text-balance text-[46px] font-semibold leading-[0.98] tracking-[-0.05em] text-foreground sm:text-[64px] lg:text-[72px]">
            Uploads,
            <br />
            <span className="text-muted-foreground">handled.</span>
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-[15.5px] leading-7 text-muted-foreground sm:text-[17px] sm:leading-8">
            Dropkit gives React apps a complete file-upload workflow — drag and drop,
            validation, real progress, retry, and cancellation — without tying you to
            a backend or hiding the pieces you want to customize.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#examples"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[hsl(var(--brand))] px-5 text-sm font-medium text-[hsl(var(--brand-foreground))] shadow-sm transition-colors hover:bg-[hsl(var(--brand)/0.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
            >
              Explore the examples
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href="#custom-queue"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
            >
              Build your own UI
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2.5 text-[12.5px] text-muted-foreground">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-1.5">
                <CircleCheck
                  className="h-3.5 w-3.5 text-[hsl(var(--brand))]"
                  aria-hidden="true"
                />
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <CodeBlock title="SingleUpload.tsx" code={HERO_CODE} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
            <span>Your API. Your headers. Your queue.</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px]">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[hsl(var(--brand))]"
                aria-hidden="true"
              />
              typed end to end
            </span>
          </div>
        </div>
      </div>

      <div className="mt-11 flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-4 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[hsl(var(--brand-soft))] text-[hsl(var(--brand))]">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            <span className="font-medium text-foreground">
              This playground is a local demo.
            </span>{" "}
            Uploads are simulated with timers and files never leave your browser. No
            cloud storage is connected.
          </p>
        </div>
        <span className="w-fit shrink-0 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
          Demo API
        </span>
      </div>
    </section>
  );
}

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );
  const [activeId, setActiveId] = useState("top");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Theme still applies for this page view when storage is unavailable.
    }
  }, [theme]);

  useEffect(() => {
    const sections = ["top", ...EXAMPLES.map((example) => example.id)]
      .map((id) => ({ id, element: document.getElementById(id) }))
      .filter(
        (section): section is { id: string; element: HTMLElement } =>
          section.element !== null
      );

    const updateActiveSection = () => {
      let current = "top";
      for (const section of sections) {
        if (section.element.getBoundingClientRect().top <= 170) {
          current = section.id;
        }
      }
      setActiveId(current);
    };

    updateActiveSection();
    window.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("resize", updateActiveSection);
    return () => {
      window.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("resize", updateActiveSection);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Sidebar
        activeId={activeId}
        theme={theme}
        onToggleTheme={() =>
          setTheme((current) => (current === "dark" ? "light" : "dark"))
        }
      />
      <div className="min-w-0 lg:pl-64">
        <MobileHeader
          theme={theme}
          onToggleTheme={() =>
            setTheme((current) => (current === "dark" ? "light" : "dark"))
          }
          activeId={activeId}
        />

        <main
          id="top"
          className="relative mx-auto max-w-[1240px] scroll-mt-20 px-4 pb-14 sm:px-6 lg:px-9 xl:px-12"
        >
          <Hero />

          <section id="examples" aria-label="Playground examples" className="scroll-mt-24">
            <div className="scroll-mt-24 pb-8 pt-14 sm:pt-16">
              <div className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[hsl(var(--brand))]">
                    Playground
                  </p>
                  <h2 className="mt-2 text-balance text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-[32px]">
                    Ten ways to put Dropkit to work.
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    Every panel is live. Add files, cancel a transfer, force a failure,
                    or build a queue with your own markup.
                  </p>
                </div>
                <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  10 examples
                </span>
              </div>
            </div>

            {EXAMPLES.map((example) => (
              <ExampleSection
                key={example.id}
                id={example.id}
                number={example.number}
                title={example.title}
                description={example.description}
                hints={example.hints}
              >
                <ExamplePanel>{example.content}</ExamplePanel>
              </ExampleSection>
            ))}
          </section>

          <footer className="mt-2 flex flex-col gap-4 border-t border-border py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6 rounded-lg" />
              <span>
                Dropkit <span className="mx-1 text-border">/</span> React file
                uploads, handled.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span>MIT licensed</span>
              <span>React 18+</span>
              <span>v0.1.0</span>
              <a
                href="#top"
                className="rounded-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Back to top
              </a>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
