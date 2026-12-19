import { forwardRef } from 'react';
import soundEngine from '../../utils/soundEngine';

const Button = forwardRef(({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  className = '',
  type = 'button',
  onClick,
  silent = false,
  ...props
}, ref) => {
  const baseClasses = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98]';

  const variants = {
    primary: 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:from-cyan-400 hover:to-blue-500 focus:ring-cyan-400 shadow-lg shadow-cyan-500/20',
    secondary: 'bg-white/10 text-slate-100 hover:bg-white/15 focus:ring-slate-400 border border-white/15',
    ghost: 'bg-transparent text-slate-300 hover:text-white hover:bg-white/10 focus:ring-slate-400',
    danger: 'bg-rose-600 text-white hover:bg-rose-500 focus:ring-rose-400 shadow-lg shadow-rose-600/20',
    success: 'bg-emerald-600 text-white hover:bg-emerald-500 focus:ring-emerald-400 shadow-lg shadow-emerald-600/20',
    outline: 'bg-transparent border border-cyan-400/50 text-cyan-300 hover:bg-cyan-500/10 focus:ring-cyan-400',
    monochrome: 'bg-white text-black hover:bg-zinc-200 focus:ring-white shadow-lg shadow-white/10',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3.5 text-base gap-2.5',
    xl: 'px-10 py-4 text-lg gap-3',
  };

  const widthClass = fullWidth ? 'w-full' : '';

  const handleClick = (e) => {
    if (!silent && !disabled && !loading) {
      soundEngine.playClick();
    }
    onClick?.(e);
  };

  return (
    <button
      ref={ref}
      type={type}
      className={`${baseClasses} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${widthClass} ${className}`}
      disabled={disabled || loading}
      onClick={handleClick}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : leftIcon ? (
        <span className="flex-shrink-0">{leftIcon}</span>
      ) : null}
      {children}
      {rightIcon && !loading && <span className="flex-shrink-0">{rightIcon}</span>}
    </button>
  );
});

Button.displayName = 'Button';

export default Button;
