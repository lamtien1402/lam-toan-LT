/* eslint-disable react-refresh/only-export-components */
import { createContext, useState, useEffect, useContext } from "react";
import axiosClient from "../services/axiosClient";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
	const [user, setUser] = useState(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const fetchMe = async () => {
			const token = localStorage.getItem("token");
			if (token) {
				try {
					const { data } = await axiosClient.get("/auth/me");
					setUser(data);
				} catch (error) {
					console.error("Error fetching user:", error);
					localStorage.removeItem("token");
					setUser(null);
				}
			}
			setLoading(false);
		};
		fetchMe();
	}, []);

	const login = (userData, token) => {
		localStorage.setItem("token", token);
		setUser(userData);
	};

	const logout = () => {
		localStorage.removeItem("token");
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
