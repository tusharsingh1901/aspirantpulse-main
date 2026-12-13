import { createContext, useState, useEffect, useCallback } from "react";
import { getUserProfile } from "../services/users/user";

export const UserContext = createContext();

const UserProvider = ({ children }) => {
    const [isUserLoggedIn, setIsUserLoggedIn] = useState(
        Boolean(localStorage.getItem("accessToken"))
    );
    const [user, setUser] = useState(null);
    const [userRole, setUserRole] = useState(null);
    const [userEmail, setUserEmail] = useState(null);
    const [userName, setUserName] = useState(null);

    const clearSession = useCallback(() => {
        localStorage.removeItem("accessToken");
        setIsUserLoggedIn(false);
        setUser(null);
        setUserRole(null);
        setUserEmail(null);
        setUserName(null);
    }, []);

    const refreshUser = useCallback(async () => {
        const token = localStorage.getItem("accessToken");
        if (!token) {
            clearSession();
            return;
        }
        try {
            const res = await getUserProfile();
            if (res?.success && res?.data) {
                setUser(res.data);
                setUserRole(res.data.role || "USER");
                setUserEmail(res.data.email || null);
                setUserName(res.data.name || null);
            } else {
                clearSession();
            }
        } catch {
            clearSession();
        }
    }, [clearSession]);

    useEffect(() => {
        if (isUserLoggedIn) {
            refreshUser();
        } else {
            setUser(null);
            setUserRole(null);
            setUserEmail(null);
            setUserName(null);
        }
    }, [isUserLoggedIn, refreshUser]);

    useEffect(() => {
        const handleStorageChange = () => {
            setIsUserLoggedIn(Boolean(localStorage.getItem("accessToken")));
        };

        const handleLogout = () => clearSession();

        window.addEventListener("storage", handleStorageChange);
        window.addEventListener("auth:logout", handleLogout);
        return () => {
            window.removeEventListener("storage", handleStorageChange);
            window.removeEventListener("auth:logout", handleLogout);
        };
    }, [clearSession]);

    const isAdmin = userRole === "ADMIN";

    return (
        <UserContext.Provider
            value={{
                isUserLoggedIn,
                setIsUserLoggedIn,
                user,
                userRole,
                userEmail,
                userName,
                isAdmin,
                refreshUser,
            }}
        >
            {children}
        </UserContext.Provider>
    );
};

export default UserProvider;
