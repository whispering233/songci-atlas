import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "../lib/cn";

const FIELD =
  "h-8 rounded-[2px] border border-ink/15 bg-paper px-2.5 text-[13px] text-ink outline-none placeholder:text-ink-faint focus:border-cinnabar/60";

export function Button({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-ink/15 bg-paper-deep px-2.5 text-[13px] text-ink transition-colors hover:border-ink/35 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(FIELD, "w-full", className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(FIELD, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-[2px] border border-ink/15 bg-paper px-2.5 py-2 text-[13px] leading-6 text-ink outline-none placeholder:text-ink-faint focus:border-cinnabar/60",
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-wide text-ink-faint">{label}</span>
      {children}
      {hint !== undefined && <span className="mt-1 block text-[11px] leading-4 text-ink-faint">{hint}</span>}
    </label>
  );
}

type Tone = "ink" | "cinnabar" | "water" | "muted";

const TONES: Record<Tone, string> = {
  ink: "border-ink/20 text-ink",
  cinnabar: "border-cinnabar/40 text-cinnabar",
  water: "border-water/50 text-water",
  muted: "border-ink/10 text-ink-faint",
};

export function Badge({ children, tone = "ink" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[2px] border px-1.5 py-0.5 text-[11px] leading-none whitespace-nowrap",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto border border-ink/10 bg-paper">
      <table className="w-full border-collapse text-[13px]">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        "sticky top-0 z-10 border-b border-ink/15 bg-paper-deep px-2.5 py-2 text-left font-normal whitespace-nowrap text-ink-soft",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-b border-ink/5 px-2.5 py-1.5 align-top", className)}>{children}</td>;
}

export function Loading() {
  return <div className="p-6 text-[13px] text-ink-faint">读取数据中…</div>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div className="border border-cinnabar/40 bg-cinnabar/5 px-3 py-2 text-[13px] text-cinnabar">
      {children}
    </div>
  );
}

export function OkNote({ children }: { children: ReactNode }) {
  return <div className="border border-water/40 bg-water/5 px-3 py-2 text-[13px] text-water">{children}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="border border-dashed border-ink/15 px-3 py-8 text-center text-[13px] text-ink-faint">{children}</div>;
}
