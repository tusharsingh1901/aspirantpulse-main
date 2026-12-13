const variants = {
  primary: 'btn--ink',
  outline: 'btn--quiet',
  ghost: 'btn--ghost',
  dark: 'btn--ink',
};

const sizes = {
  sm: 'btn--sm',
  md: '',
  lg: '',
};

const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}) => {
  return (
    <button
      className={`btn ${variants[variant] || variants.primary} ${sizes[size] || ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export default Button;
