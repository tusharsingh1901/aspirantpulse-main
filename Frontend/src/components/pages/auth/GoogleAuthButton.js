import { useState } from "react";
import { GoogleOAuthProvider, useGoogleLogin } from "@react-oauth/google";
import axios from "axios";
import { Button } from "../../ui";

const GoogleIcon = () => (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615Z" />
        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.185l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" />
        <path fill="#FBBC05" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332Z" />
        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.163 6.656 3.58 9 3.58Z" />
    </svg>
);

const GoogleAuthButtonInner = ({ label, onLoggedIn, onError, className = "" }) => {
    const [loading, setLoading] = useState(false);

    const googleLogin = useGoogleLogin({
        scope: "openid email profile",
        onSuccess: async (tokenResponse) => {
            setLoading(true);
            onError("");
            try {
                const response = await axios.post(
                    `${(process.env.REACT_APP_BACKEND_URL || "http://localhost:5000").replace(/\/$/, "")}/api/v1/users/google`,
                    { accessToken: tokenResponse.access_token },
                    { withCredentials: true }
                );
                if (response.data?.success && response.data?.user?.accessToken) {
                    localStorage.setItem("accessToken", response.data.user.accessToken);
                    onLoggedIn();
                } else {
                    onError(response.data?.message || "Google sign-in failed. Please try again.");
                }
            } catch (err) {
                onError(err.response?.data?.message || "Google sign-in failed. Please try again.");
            } finally {
                setLoading(false);
            }
        },
        onError: () => {
            onError("Google sign-in failed. Please try again.");
        },
        onNonOAuthError: (err) => {
            if (err?.type === "popup_closed" || err?.type === "popup_failed_to_open") {
                return;
            }
            onError("Google sign-in was blocked. Please allow popups and try again.");
        },
    });

    return (
        <Button
            variant="outline"
            className={`w-full ${className}`}
            type="button"
            disabled={loading}
            onClick={() => googleLogin()}
        >
            <GoogleIcon />
            {loading ? "Signing in..." : label}
        </Button>
    );
};

const GoogleAuthButton = ({ label, onLoggedIn, onError, className = "" }) => {
    const clientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;

    if (!clientId) {
        return (
            <Button
                variant="outline"
                className={`w-full ${className}`}
                type="button"
                onClick={() =>
                    onError("Google sign-in is not configured. Add REACT_APP_GOOGLE_CLIENT_ID and restart the app.")
                }
            >
                <GoogleIcon />
                {label}
            </Button>
        );
    }

    return (
        <GoogleOAuthProvider clientId={clientId}>
            <GoogleAuthButtonInner label={label} onLoggedIn={onLoggedIn} onError={onError} className={className} />
        </GoogleOAuthProvider>
    );
};

export default GoogleAuthButton;
