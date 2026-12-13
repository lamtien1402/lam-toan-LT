import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { confirmDialog } from "../services/dialogs";
import { getErrorMessage } from "../services/apiError";
import axiosClient from "../services/axiosClient";
import PasswordInput from "./PasswordInput";
import {
	MAX_BULK_PASSWORD_RESET,
	MIN_EMAIL_SEARCH_LENGTH,
	ROLE_LABELS,
} from "../constants";

const EMPTY_PASSWORD_RESET = { newPassword: "", confirmPassword: "" };

const AdminPasswordReset = () => {
	const [emailSearch, setEmailSearch] = useState("");
	const [suggestions, setSuggestions] = useState([]);
	const [suggestionsOpen, setSuggestionsOpen] = useState(false);
	const [activeSuggestion, setActiveSuggestion] = useState(-1);
	const [searching, setSearching] = useState(false);
	const [searchError, setSearchError] = useState("");
	const [selectedUsers, setSelectedUsers] = useState([]);
	const [passwords, setPasswords] = useState(EMPTY_PASSWORD_RESET);
	const [resetError, setResetError] = useState("");
	const [resetSaving, setResetSaving] = useState(false);
	const searchTimer = useRef(null);
	const searchSequence = useRef(0);

	useEffect(() => () => {
		if (searchTimer.current) window.clearTimeout(searchTimer.current);
		searchSequence.current += 1;
	}, []);

	const availableSuggestions = suggestions.filter(
		(suggestion) => !selectedUsers.some((user) => user._id === suggestion._id),
	);

	const handleEmailSearch = (event) => {
		const value = event.target.value;
		setEmailSearch(value);
		setSuggestionsOpen(true);
		setActiveSuggestion(-1);
		setSearchError("");
		if (searchTimer.current) window.clearTimeout(searchTimer.current);

		const search = value.trim();
		const sequence = ++searchSequence.current;
		if (search.length < MIN_EMAIL_SEARCH_LENGTH) {
			setSuggestions([]);
			setSearching(false);
			return;
		}

		setSearching(true);
		setSuggestions([]);
		searchTimer.current = window.setTimeout(async () => {
			try {
				const { data } = await axiosClient.get("/admin/users/suggestions", {
					params: { search },
				});
				if (sequence === searchSequence.current) setSuggestions(data.users);
			} catch (error) {
				if (sequence === searchSequence.current) {
					setSearchError(getErrorMessage(error, "Không thể tìm email"));
				}
			} finally {
				if (sequence === searchSequence.current) setSearching(false);
			}
		}, 250);
	};

	const addUser = (user) => {
		if (selectedUsers.some((selected) => selected._id === user._id)) return;
		if (selectedUsers.length >= MAX_BULK_PASSWORD_RESET) {
			setSearchError(`Mỗi lần chỉ có thể chọn tối đa ${MAX_BULK_PASSWORD_RESET} tài khoản.`);
			return;
		}

		setSelectedUsers((current) => [...current, user]);
		setEmailSearch("");
		setSuggestions([]);
		setSuggestionsOpen(false);
		setActiveSuggestion(-1);
		setSearchError("");
		setResetError("");
		setPasswords(EMPTY_PASSWORD_RESET);
		searchSequence.current += 1;
		if (searchTimer.current) window.clearTimeout(searchTimer.current);
		setSearching(false);
	};

	const removeUser = (userId) => {
		setSelectedUsers((current) => current.filter((user) => user._id !== userId));
		setPasswords(EMPTY_PASSWORD_RESET);
		setResetError("");
	};

	const handleSearchKeyDown = (event) => {
		if (event.key === "Escape") {
			setSuggestionsOpen(false);
			setActiveSuggestion(-1);
			return;
		}
		if (!suggestionsOpen || availableSuggestions.length === 0) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setActiveSuggestion((current) => (current + 1) % availableSuggestions.length);
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setActiveSuggestion((current) =>
				current <= 0 ? availableSuggestions.length - 1 : current - 1,
			);
		} else if (event.key === "Enter" && activeSuggestion >= 0) {
			event.preventDefault();
			addUser(availableSuggestions[activeSuggestion]);
		}
	};

	const submitPasswordReset = async (event) => {
		event.preventDefault();
		setResetError("");
		if (passwords.newPassword !== passwords.confirmPassword) {
			setResetError("Mật khẩu nhập lại chưa khớp.");
			return;
		}

		const confirmed = await confirmDialog({
			title: "Đặt lại mật khẩu hàng loạt?",
			text: `Cùng một mật khẩu mới sẽ được đặt cho ${selectedUsers.length} tài khoản đã chọn. Các phiên đăng nhập cũ sẽ bị đăng xuất.`,
			confirmText: `Đặt lại cho ${selectedUsers.length} tài khoản`,
			danger: true,
		});
		if (!confirmed) return;

		setResetSaving(true);
		try {
			const { data } = await axiosClient.patch("/admin/users/passwords", {
				userIds: selectedUsers.map((user) => user._id),
				newPassword: passwords.newPassword,
			});
			toast.success(
				`Đã đặt lại mật khẩu cho ${data.updatedCount} tài khoản. Các phiên cũ đã bị thu hồi.`,
			);
			setSelectedUsers([]);
			setPasswords(EMPTY_PASSWORD_RESET);
		} catch (error) {
			setResetError(getErrorMessage(error, "Không thể đặt lại mật khẩu"));
		} finally {
			setResetSaving(false);
		}
	};

	return (
		<section className="tm-sheet tm-admin-reset" aria-labelledby="admin-reset-title">
			<h2 className="tm-heading" id="admin-reset-title">Đặt lại mật khẩu</h2>
			<p className="tm-subtitle">
				Nhập ít nhất {MIN_EMAIL_SEARCH_LENGTH} ký tự để tìm email có chứa nội dung đó, sau đó chọn các tài khoản cần đặt lại.
			</p>
			<div className="tm-admin-reset__lookup">
				<div className="tm-field">
					<label className="tm-label" htmlFor="admin-reset-email">Tìm email người dùng</label>
					<div className="tm-admin-reset__autocomplete">
					<input
						className="tm-input"
						id="admin-reset-email"
						type="search"
						autoComplete="off"
						maxLength={254}
						role="combobox"
						aria-autocomplete="list"
						aria-expanded={suggestionsOpen && emailSearch.trim().length >= MIN_EMAIL_SEARCH_LENGTH}
						aria-controls="admin-email-suggestions"
						aria-activedescendant={
							activeSuggestion >= 0
								? `admin-email-suggestion-${availableSuggestions[activeSuggestion]?._id}`
								: undefined
						}
						placeholder="Ví dụ: abc"
						value={emailSearch}
						disabled={resetSaving}
						onChange={handleEmailSearch}
						onKeyDown={handleSearchKeyDown}
						onFocus={() => setSuggestionsOpen(true)}
					/>
					{suggestionsOpen && emailSearch.trim().length >= MIN_EMAIL_SEARCH_LENGTH && (
						<div className="tm-admin-reset__suggestions" id="admin-email-suggestions" role="listbox" aria-label="Gợi ý email">
							{searching && <div className="tm-admin-reset__suggestion-state" role="status">Đang tìm email...</div>}
							{!searching && searchError && <div className="tm-admin-reset__suggestion-state tm-admin-reset__error" role="alert">{searchError}</div>}
							{!searching && !searchError && availableSuggestions.length === 0 && (
								<div className="tm-admin-reset__suggestion-state">Không còn email phù hợp chưa được chọn.</div>
							)}
							{!searchError && availableSuggestions.map((user, index) => (
								<button
									className={`tm-admin-reset__suggestion${activeSuggestion === index ? " is-active" : ""}`}
									id={`admin-email-suggestion-${user._id}`}
									key={user._id}
									type="button"
									role="option"
									aria-selected={activeSuggestion === index}
									disabled={resetSaving || selectedUsers.length >= MAX_BULK_PASSWORD_RESET}
									onClick={() => addUser(user)}>
									<strong>{user.email}</strong>
									<span>{user.name} · {ROLE_LABELS[user.role] ?? user.role}{user.isActive ? "" : " · Đang khóa"}</span>
								</button>
							))}
						</div>
					)}
					</div>
				</div>
				<p className="tm-admin-reset__lookup-hint">Tối đa {MAX_BULK_PASSWORD_RESET} tài khoản trong một lần.</p>
			</div>

			{selectedUsers.length > 0 && (
				<div className="tm-admin-reset__details">
					<div className="tm-admin-reset__selected-heading">
						<h3 className="tm-heading">Tài khoản được chọn ({selectedUsers.length})</h3>
						<button
							className="tm-textlink"
							type="button"
							disabled={resetSaving}
							onClick={() => {
								setSelectedUsers([]);
								setPasswords(EMPTY_PASSWORD_RESET);
								setResetError("");
							}}>
							Xóa toàn bộ
						</button>
					</div>
					<ul className="tm-admin-reset__selected-list">
						{selectedUsers.map((user) => (
							<li className="tm-admin-reset__selected-user" key={user._id}>
								<span className="tm-admin-reset__selected-identity">
									<strong>{user.name}</strong>
									<span>{user.email}</span>
									<span className="tm-meta">{ROLE_LABELS[user.role] ?? user.role}{user.isActive ? "" : " · Đang khóa"}</span>
								</span>
								<button
									className="tm-btn tm-btn--ghost"
									type="button"
									disabled={resetSaving}
									aria-label={`Bỏ ${user.email} khỏi danh sách`}
									onClick={() => removeUser(user._id)}>
									Bỏ
								</button>
							</li>
						))}
					</ul>

					<form className="tm-form" onSubmit={submitPasswordReset}>
						<div className="tm-form__pair">
							<label className="tm-field" htmlFor="admin-new-password">
								<span className="tm-label">Mật khẩu mới áp dụng cho tất cả tài khoản đã chọn</span>
								<PasswordInput
									className="tm-input"
									id="admin-new-password"
									autoComplete="new-password"
									minLength={6}
									maxLength={72}
									required
									value={passwords.newPassword}
									disabled={resetSaving}
									onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))}
								/>
							</label>
							<label className="tm-field" htmlFor="admin-confirm-password">
								<span className="tm-label">Nhập lại mật khẩu mới</span>
								<PasswordInput
									className="tm-input"
									id="admin-confirm-password"
									autoComplete="new-password"
									minLength={6}
									maxLength={72}
									required
									value={passwords.confirmPassword}
									disabled={resetSaving}
									onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))}
								/>
							</label>
						</div>
						<p className="tm-admin-reset__note">
							Mật khẩu phải từ 6 đến 72 ký tự. Đặt lại sẽ thu hồi phiên đăng nhập cũ; tài khoản bị khóa vẫn giữ trạng thái khóa.
						</p>
						{resetError && <p className="tm-admin-reset__error" role="alert">{resetError}</p>}
						<button className="tm-btn tm-btn--primary" type="submit" disabled={resetSaving}>
							{resetSaving ? "Đang đặt lại..." : `Đặt lại cho ${selectedUsers.length} tài khoản`}
						</button>
					</form>
				</div>
			)}
		</section>
	);
};

export default AdminPasswordReset;
