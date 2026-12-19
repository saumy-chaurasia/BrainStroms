const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  className = '',
  dot = false,
  dotColor,
  ...props
}) => {
  const variants = {
    default: 'bg-white/10 text-slate-200 border border-white/10',
    primary: 'bg-cyan-500/15 text-cyan-300 border border-cyan-400/25',
    success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25',
    warning: 'bg-amber-500/15 text-amber-300 border border-amber-400/25',
    danger: 'bg-rose-500/15 text-rose-300 border border-rose-400/25',
    info: 'bg-sky-500/15 text-sky-300 border border-sky-400/25',
    outline: 'bg-transparent border border-white/20 text-slate-300',
  };

  const sizes = {
    sm: 'px-2.5 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs',
    lg: 'px-3.5 py-1 text-sm',
  };

  const dotColors = {
    primary: 'bg-cyan-400',
    success: 'bg-emerald-400',
    warning: 'bg-amber-400',
    danger: 'bg-rose-400',
    info: 'bg-sky-400',
    dark: 'bg-slate-400',
  };

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 font-medium rounded-full
        ${variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}
      `}
      {...props}
    >
      {dot && (
        <span className={`w-1.5 h-1.5 rounded-full ${dotColors[dotColor] || dotColor || 'bg-slate-400'}`} />
      )}
      {children}
    </span>
  );
};

export default Badge;
