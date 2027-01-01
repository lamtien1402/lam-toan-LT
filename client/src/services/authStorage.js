const TOKEN_KEY = "token";
const REMEMBERED_EMAIL_KEY = "rememberedLoginEmail";

export const getAuthToken = () =>
	sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);

export function clearAuthToken() {
	sessionStorage.removeItem(TOKEN_KEY);
	localStorage.removeItem(TOKEN_KEY);
}

export function saveAuthToken(token, remember = !sessionStorage.getItem(TOKEN_KEY) && Boolean(localStorage.getItem(TOKEN_KEY))) {
	clearAuthToken();
	(remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

export const getRememberedEmail = () => localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? "";

export function saveRememberedEmail(email, remember) {
	if (remember) localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
	else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
}
