import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { X } from 'lucide-react';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2';
  const sizes = {
    sm: 'px-3 py-1.5 text-[13px]',
    md: 'px-4 py-2 text-[14px]',
  };
  const variants = {
    primary: 'bg-[#17181C] text-white hover:bg-[#2C3039]',
    secondary: 'bg-white text-[#17181C] border border-[#E4E6EA] hover:bg-[#F6F7F8]',
    danger: 'bg-[#B91C1C] text-white hover:bg-[#991B1B]',
    ghost: 'bg-transparent text-[#4A4F5A] hover:bg-[#EFF0F2] hover:text-[#17181C]',
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Card({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`bg-white border border-[#E4E6EA] rounded-xl ${className}`}>
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[#E4E6EA]">
      <div className="min-w-0">
        <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[#17181C] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-[14px] text-[#646872] max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E4E6EA] rounded-xl px-6 py-12 text-center">
      <h3 className="text-[16px] font-semibold text-[#17181C]">{title}</h3>
      <p className="mt-2 text-[14px] text-[#646872] max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center gap-2.5 flex-wrap">{action}</div>}
    </div>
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
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-medium text-[#17181C]">{label}</span>
      {children}
      {hint && <span className="block text-[12px] text-[#646872]">{hint}</span>}
    </label>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`w-full rounded-lg border border-[#D4D7DD] bg-white px-3.5 py-2 text-[14px] text-[#17181C] placeholder:text-[#8A8F9A] focus:border-[#17181C] focus:outline-none transition-colors ${className}`}
      {...props}
    />
  );
}

export function Select({ className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full rounded-lg border border-[#D4D7DD] bg-white px-3.5 py-2 text-[14px] text-[#17181C] focus:border-[#17181C] focus:outline-none transition-colors ${className}`}
      {...props}
    />
  );
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-lg border border-[#D4D7DD] bg-white px-3.5 py-2 text-[14px] text-[#17181C] placeholder:text-[#8A8F9A] focus:border-[#17181C] focus:outline-none transition-colors ${className}`}
      {...props}
    />
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${
          wide ? 'max-w-2xl' : 'max-w-lg'
        } max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-[#E4E6EA] shadow-xl`}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E6EA] sticky top-0 bg-white z-10">
          <h2 className="text-[17px] font-semibold text-[#17181C]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="p-1.5 rounded-lg text-[#646872] hover:bg-[#EFF0F2] hover:text-[#17181C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function MetaRow({ items }: { items: (string | undefined | null)[] }) {
  const filtered = items.filter((i): i is string => Boolean(i && i.trim()));
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#646872]">
      {filtered.map((item, idx) => (
        <span key={`${item}-${idx}`} className="inline-flex items-center gap-2">
          {idx > 0 && <span aria-hidden="true">·</span>}
          <span>{item}</span>
        </span>
      ))}
    </div>
  );
}
