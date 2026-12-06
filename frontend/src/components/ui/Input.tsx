import React from "react";

interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}

export function FieldWrapper({
  label,
  htmlFor,
  hint,
  error,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-semibold uppercase tracking-wider text-foreground-muted"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-coral">{error}</p>
      ) : (
        hint && <p className="text-xs text-foreground-muted">{hint}</p>
      )}
    </div>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export function Input({
  label,
  hint,
  error,
  leftIcon,
  rightSlot,
  id,
  className = "",
  ...rest
}: InputProps) {
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error}>
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 text-foreground-muted">
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          className={`h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-foreground placeholder:text-foreground-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:bg-surface-muted disabled:opacity-65 ${
            leftIcon ? "pl-10" : ""
          } ${rightSlot ? "pr-11" : ""} ${
            error ? "border-coral focus:border-coral focus:ring-coral/15" : "border-border"
          } ${className}`}
          {...rest}
        />
        {rightSlot && (
          <div className="absolute right-2.5 flex items-center">{rightSlot}</div>
        )}
      </div>
    </FieldWrapper>
  );
}

interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Textarea({
  label,
  hint,
  error,
  id,
  className = "",
  ...rest
}: TextareaProps) {
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error}>
      <textarea
        id={id}
        className={`min-h-[96px] w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-foreground-muted/60 transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 ${
          error ? "border-coral focus:border-coral focus:ring-coral/15" : "border-border"
        } ${className}`}
        {...rest}
      />
    </FieldWrapper>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export function Select({
  label,
  hint,
  error,
  id,
  className = "",
  children,
  ...rest
}: SelectProps) {
  return (
    <FieldWrapper label={label} htmlFor={id} hint={hint} error={error}>
      <select
        id={id}
        className={`h-11 w-full rounded-xl border bg-surface px-3.5 text-sm text-foreground transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 ${
          error ? "border-coral focus:border-coral focus:ring-coral/15" : "border-border"
        } ${className}`}
        {...rest}
      >
        {children}
      </select>
    </FieldWrapper>
  );
}
