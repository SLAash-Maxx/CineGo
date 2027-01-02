import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import socket, { syncSocketAuthentication } from "../services/socket";
import { watchSessionExpiry } from "../services/watchSessionExpiry";
import { fetchMe } from "../modules/users/services/authService";
import { AuthContext } from "./authContext";

const TOKEN_KEY = "cinego_token";

const readToken = () => {
    try {
        return localStorage.getItem(TOKEN_KEY);
    } catch {
        return null; 
    }
};

const saveToken = (token) => {
    try {
        if (token) localStorage.setItem(TOKEN_KEY, token);
        else localStorage.removeItem(TOKEN_KEY);
    } catch {
        
    }
};


const applyToken = (token) => {
    if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`;
    else delete api.defaults.headers.common.Authorization;
};

function AuthProvider({ children }) {
    const [token, setToken] = useState(() => {
        const stored = readToken();
        applyToken(stored); 
        return stored;
    });
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(Boolean(token));

    const logout = useCallback(() => {
        saveToken(null);
        applyToken(null);
        syncSocketAuthentication(null);
        setLoading(false);
        setToken(null);
        setUser(null);
    }, []);

    const login = useCallback((newToken, newUser) => {
        saveToken(newToken);
        applyToken(newToken);
        syncSocketAuthentication(newToken);
        setToken(newToken);
        setUser(newUser);
    }, []);


    useEffect(() => {
        syncSocketAuthentication(token);
    }, [token]);

    useEffect(() => {
        return watchSessionExpiry(socket, token, logout);
    }, [token, logout]);

    const updateUser = useCallback((newUser) => setUser(newUser), []);

    useEffect(() => {
        if (!token || user) return;
        let cancelled = false;
        fetchMe()
            .then((res) => { if (!cancelled) setUser(res.data.data.user); })
            .catch(() => { if (!cancelled) logout(); })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [token, user, logout]);

    useEffect(() => {
        const id = api.interceptors.response.use(
            (response) => response,
            (error) => {
                const isLoginCall = error.config?.url?.includes("/api/auth/login");
                if (error.response?.status === 401 && !isLoginCall) logout();
                return Promise.reject(error);
            }
        );
        return () => api.interceptors.response.eject(id);
    }, [logout]);

    const value = useMemo(
        () => ({ user, token, loading, isAdmin: user?.role === "admin", login, logout, updateUser }),
        [user, token, loading, login, logout, updateUser]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;