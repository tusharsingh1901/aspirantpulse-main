const variants = {
  default: '',
  primary: '',
  success: 'tag--open',
  category: '',
};

const Badge = ({ children, variant = 'default', className = '' }) => {
  return <span className={`tag ${variants[variant] || ''} ${className}`}>{children}</span>;
};

export default Badge;
