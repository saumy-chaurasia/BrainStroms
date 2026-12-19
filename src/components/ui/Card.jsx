import { forwardRef } from 'react';

const Card = forwardRef(({
  children,
  className = '',
  hover = false,
  padding = 'p-6',
  ...props
}, ref) => {
  return (
    <div
      ref={ref}
      className={`
        bg-slate-900/75 backdrop-blur-xl rounded-2xl shadow-xl shadow-black/30
        border border-white/10 text-slate-100 overflow-hidden
        transition-all duration-200
        ${hover ? 'hover:border-cyan-400/40 hover:shadow-cyan-500/10 hover:-translate-y-1 cursor-pointer' : ''}
        ${padding} ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export const CardHeader = forwardRef(({
  children,
  className = '',
  ...props
}, ref) => (
  <div ref={ref} className={`mb-4 ${className}`} {...props}>
    {children}
  </div>
));

CardHeader.displayName = 'CardHeader';

export const CardTitle = forwardRef(({
  children,
  className = '',
  ...props
}, ref) => (
  <h3 ref={ref} className={`text-xl font-semibold text-white ${className}`} {...props}>
    {children}
  </h3>
));

CardTitle.displayName = 'CardTitle';

export const CardDescription = forwardRef(({
  children,
  className = '',
  ...props
}, ref) => (
  <p ref={ref} className={`text-slate-400 text-sm mt-1 ${className}`} {...props}>
    {children}
  </p>
));

CardDescription.displayName = 'CardDescription';

export const CardContent = forwardRef(({
  children,
  className = '',
  ...props
}, ref) => (
  <div ref={ref} className={className} {...props}>
    {children}
  </div>
));

CardContent.displayName = 'CardContent';

export const CardFooter = forwardRef(({
  children,
  className = '',
  ...props
}, ref) => (
  <div ref={ref} className={`mt-4 pt-4 border-t border-white/10 ${className}`} {...props}>
    {children}
  </div>
));

CardFooter.displayName = 'CardFooter';

export default Card;
