import { useId } from 'react';

const Input = ({ label, className = '', id, ...props }) => {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <input id={inputId} className={`field ${className}`} {...props} />
    </div>
  );
};

export default Input;
