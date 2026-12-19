import React, { useState, useContext } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import axios from "axios";
import { UserContext } from "../../../context/UserContext";
import GoogleAuthButton from "./GoogleAuthButton";
import AuthLayout, { authFieldClass } from "./AuthLayout";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setIsUserLoggedIn } = useContext(UserContext);
  const redirectTo = location.state?.from || "/";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitted(true);
    setError("");
    const errors = {};

    if (!name) errors.name = "Name is required";
    if (!email) errors.email = "Email is required";
    if (!password) errors.password = "Password is required";
    if (password && password.length < 6) errors.password = "Password must be at least 6 characters";
    if (password !== confirmPassword) errors.confirmPassword = "Passwords do not match";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    try {
      const response = await axios.post(
        `${(process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "")}/api/v1/users/signup`,
        { name, email, password },
        { withCredentials: true }
      );
      if (response.data?.success) {
        navigate("/login");
      } else {
        setError(response.data?.message || "Signup failed. Please try again.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "An error occurred. Please try again.");
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Sign up to save exams and see matches based on your education and eligibility."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="signup-name" className="block text-sm font-medium text-ink mb-1.5">Full name</label>
          <input
            id="signup-name"
            name="name"
            autoComplete="name"
            aria-invalid={Boolean(isSubmitted && fieldErrors.name) || undefined}
            value={name}
            onChange={(e) => setName(e.target.value)}
            
            className={authFieldClass}
          />
          {isSubmitted && fieldErrors.name && <p className="text-danger text-sm mt-1">{fieldErrors.name}</p>}
        </div>
        <div>
          <label htmlFor="signup-email" className="block text-sm font-medium text-ink mb-1.5">Email</label>
          <input
            id="signup-email"
            name="email"
            autoComplete="email"
            aria-invalid={Boolean(isSubmitted && fieldErrors.email) || undefined}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={authFieldClass}
          />
          {isSubmitted && fieldErrors.email && <p className="text-danger text-sm mt-1">{fieldErrors.email}</p>}
        </div>
        <div>
          <label htmlFor="signup-password" className="block text-sm font-medium text-ink mb-1.5">Password</label>
          <div className="relative">
            <input
              id="signup-password"
              name="password"
              autoComplete="new-password"
              aria-invalid={Boolean(isSubmitted && fieldErrors.password) || undefined}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 6 characters"
              className={`${authFieldClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((open) => !open)}
              className="icon-btn absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {isSubmitted && fieldErrors.password && <p className="text-danger text-sm mt-1">{fieldErrors.password}</p>}
        </div>
        <div>
          <label htmlFor="signup-confirm" className="block text-sm font-medium text-ink mb-1.5">Confirm password</label>
          <input
            id="signup-confirm"
            name="confirmPassword"
            autoComplete="new-password"
            aria-invalid={Boolean(isSubmitted && fieldErrors.confirmPassword) || undefined}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            
            className={authFieldClass}
          />
          {isSubmitted && fieldErrors.confirmPassword && (
            <p className="text-danger text-sm mt-1">{fieldErrors.confirmPassword}</p>
          )}
        </div>
        {error && <p className="text-danger text-sm border border-danger/40 bg-danger-light rounded-input px-3 py-2" role="alert">{error}</p>}
        <button type="submit" className="btn btn--ink w-full">
          Create account
        </button>
      </form>

      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-rule" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-cotton px-3 text-muted text-sm">or</span>
        </div>
      </div>

      <GoogleAuthButton
        label="Sign up with Google"
        className=""
        onLoggedIn={() => {
          setIsUserLoggedIn(true);
          navigate(redirectTo, { replace: true });
        }}
        onError={setError}
      />

      <p className="text-sm text-ink-2 mt-6">
        Already have an account?{" "}
        <Link to="/login" className="link font-medium text-accent">Log in</Link>
      </p>
    </AuthLayout>
  );
};

export default Signup;
