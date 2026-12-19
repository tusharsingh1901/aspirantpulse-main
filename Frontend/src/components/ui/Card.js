import { forwardRef } from 'react';

const Card = forwardRef(({ children, className = '', hover = false, ...props }, ref) => {
  return (
    <div
      ref={ref}
      className={`bg-cotton rounded-card border border-rule shadow-card ${hover ? 'hover:border-rule-2 transition-colors duration-micro' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
});

Card.displayName = 'Card';

export default Card;
