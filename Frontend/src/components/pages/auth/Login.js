import React, { useState, useContext } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import axios from "axios";
import { UserContext } from "../../../context/UserContext";
import GoogleAuthButton from "./GoogleAuthButton";
import AuthLayout, { authFieldClass } from "./AuthLayout";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setIsUserLoggedIn } = useContext(UserContext);
  const redirectTo = location.state?.from || "/";
  const canSubmit = Boolean(email && password);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitted(true);
    setEmailError("");
    setError("");

    if (!email) { setEmailError("Email is required"); return; }
    if (!password) { setError("Password is required"); return; }

    try {
      const response = await axios.post(
        `${(process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "")}/api/v1/users/login`,
        { email, password },
        { withCredentials: true }
      );
      if (response.data.success) {
        localStorage.setItem("accessToken", response.data.user.accessToken);
        setIsUserLoggedIn(true);
        navigate(redirectTo, { replace: true });
      } else {
        setError(response.data.message);
      }
    } catch (err) {
      setError(err.response?.data?.message || "An error occurred. Please try again.");
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Enter your email and password to open your exam dashboard."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-sm font-medium text-ink mb-1.5">Email</label>
          <input
            id="login-email"
            name="email"
            autoComplete="email"
            aria-invalid={Boolean(isSubmitted && emailError) || undefined}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={authFieldClass}
          />
          {isSubmitted && emailError && (
            <p className="text-danger text-sm mt-1">{emailError}</p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="block text-sm font-medium text-ink mb-1.5">Password</label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              autoComplete="current-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              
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
        </div>

        {error && (
          <p className="text-danger text-sm border border-danger/40 bg-danger-light rounded-input px-3 py-2" role="alert">{error}</p>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="btn btn--ink w-full"
        >
          Log in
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
        label="Continue with Google"
        className=""
        onLoggedIn={() => {
          setIsUserLoggedIn(true);
          navigate(redirectTo, { replace: true });
        }}
        onError={setError}
      />

      <p className="text-sm text-ink-2 mt-6">
        Don&apos;t have an account?{" "}
        <Link to="/signup" className="link font-medium text-accent">Sign up</Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
