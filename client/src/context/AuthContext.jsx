/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useContext } from "react";
import axiosClient from "../services/axiosClient";
import { clearAuthToken, getAuthToken, saveAuthToken } from "../services/authStorage";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
	const [user, setUser] = useState(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchMe = async () => {
			const token = getAuthToken();
			if (token) {
				try {
					const { data } = await axiosClient.get("/auth/me");
					setUser(data);
				} catch (error) {
					console.error("Error fetching user:", error);
					if ([401, 403].includes(error.response?.status)) clearAuthToken();
					setUser(null);
				}
			}
			setLoading(false);
		};
		fetchMe();
	}, []);

	const login = (userData, token, remember) => {
		saveAuthToken(token, remember);
		setUser(userData);
	};

	const logout = () => {
		clearAuthToken();
		setUser(null);
	};

	return (
		<AuthContext.Provider value={{ user, setUser, login, logout, loading }}>
			{children}
		</AuthContext.Provider>
	);
};

// Tạo thêm custom hook để sau này gọi dùng nhanh hơn
export const useAuth = () => useContext(AuthContext);
