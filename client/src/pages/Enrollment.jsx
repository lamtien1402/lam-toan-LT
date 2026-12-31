import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import LoadingState from "../components/LoadingState";
import { useAuth } from "../context/AuthContext";
import { ADMIN_ROLES } from "../constants";
import axiosClient from "../services/axiosClient";
import { getErrorMessage } from "../services/apiError";
import "./enrollment.css";

const options = [
	{ key: "inPerson", title: "Học trực tiếp" },
	{ key: "fullMaterials", title: "Gói Full tài liệu" },
];

export default function Enrollment() {
	const { user } = useAuth();
	const isAdmin = ADMIN_ROLES.includes(user?.role);
	const [settings, setSettings] = useState(null);
	const [draft, setDraft] = useState(null);
	const [error, setError] = useState("");
	const [retry, setRetry] = useState(0);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		axiosClient.get("/enrollment", { signal: controller.signal })
			.then(({ data }) => { if (!controller.signal.aborted) setSettings(data); })
			.catch((err) => {
				if (!controller.signal.aborted) setError(getErrorMessage(err, "Không tải được thông tin đăng ký."));
			});
		return () => controller.abort();
	}, [retry]);

	function edit() {
		setDraft(Object.fromEntries(options.map(({ key }) => [key, {
			benefits: settings[key].benefits.join("\n"),
			contactUrl: settings[key].contactUrl,
			zaloUrl: settings[key].zaloUrl ?? "",
			contactLabel: settings[key].contactLabel ?? "",
		}])));
	}

	function update(key, field, value) {
		setDraft((current) => ({ ...current, [key]: { ...current[key], [field]: value } }));
	}

	async function save(event) {
		event.preventDefault();
		setSaving(true);
		try {
			const payload = Object.fromEntries(options.map(({ key }) => [key, {
				benefits: draft[key].benefits.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
				contactUrl: draft[key].contactUrl.trim(),
				zaloUrl: draft[key].zaloUrl.trim(),
				contactLabel: draft[key].contactLabel.trim(),
			}]));
			const { data } = await axiosClient.put("/enrollment", payload);
			setSettings(data);
			setDraft(null);
			toast.success("Đã cập nhật thông tin đăng ký.");
		} catch (err) {
			toast.error(getErrorMessage(err, "Không kết nối được API để lưu thông tin đăng ký. Nội dung bạn nhập vẫn còn."));
		} finally {
			setSaving(false);
		}
	}

	if (error) return (
		<div className="tm-state" role="alert">
			<p>{error}</p>
			<button type="button" className="tm-btn tm-btn--primary" onClick={() => {
				setError("");
				setRetry((value) => value + 1);
			}}>Thử lại</button>
		</div>
	);
	if (!settings) return <LoadingState message="Đang tải thông tin đăng ký..." />;

	return (
		<div className="tm-page tm-enrollment">
			<header className="tm-pagehead">
				<h1 className="tm-title">Đăng ký học</h1>
				{isAdmin && !draft && <button type="button" className="tm-btn tm-btn--ghost" onClick={edit}>
					Chỉnh quyền lợi và liên hệ
				</button>}
			</header>
			{isAdmin && draft ? (
				<form className="tm-form" onSubmit={save}>
					<div className="tm-enrollment__grid">
						{options.map(({ key, title }) => (
							<fieldset key={key} className="tm-sheet tm-form" disabled={saving}>
								<legend className="tm-heading">{title}</legend>
								<label className="tm-field">
									<span className="tm-label">Quyền lợi (mỗi dòng một mục)</span>
									<textarea className="tm-input" rows={6} maxLength={5020} value={draft[key].benefits}
										onChange={(event) => update(key, "benefits", event.target.value)} />
								</label>
								<label className="tm-field">
									<span className="tm-label">Link Facebook</span>
									<input className="tm-input" maxLength={500} placeholder="https://facebook.com/…"
										value={draft[key].contactUrl} onChange={(event) => update(key, "contactUrl", event.target.value)} />
								</label>
								<label className="tm-field">
									<span className="tm-label">Link Zalo</span>
									<input className="tm-input" maxLength={500} placeholder="https://zalo.me/…"
										value={draft[key].zaloUrl} onChange={(event) => update(key, "zaloUrl", event.target.value)} />
								</label>
								<label className="tm-field">
									<span className="tm-label">Tên nơi liên hệ (tùy chọn)</span>
									<input className="tm-input" maxLength={80} placeholder="Ví dụ: Zalo của thầy"
										value={draft[key].contactLabel} onChange={(event) => update(key, "contactLabel", event.target.value)} />
								</label>
							</fieldset>
						))}
					</div>
					<div className="tm-actions">
						<button type="submit" className="tm-btn tm-btn--primary" disabled={saving}>
							{saving ? "Đang lưu…" : "Lưu thay đổi"}
						</button>
						<button type="button" className="tm-btn tm-btn--ghost" disabled={saving} onClick={() => setDraft(null)}>Hủy</button>
					</div>
				</form>
			) : (
				<div className="tm-enrollment__grid">
					{options.map(({ key, title }) => {
						const { benefits, contactUrl, zaloUrl, contactLabel } = settings[key];
						return (
							<section key={key} className="tm-sheet tm-enrollment__card">
								<h2>{title}</h2>
								{benefits.length > 0 && <ul>{benefits.map((benefit, index) => <li key={index}>{benefit}</li>)}</ul>}
								<div className="tm-enrollment__action">
									{!contactUrl && !zaloUrl && <p>Chưa có thông tin liên hệ.</p>}
									{contactLabel && (contactUrl || zaloUrl) && <p>{contactLabel}</p>}
									{contactUrl && (
										<a className="tm-btn tm-enrollment__facebook" href={contactUrl}
											aria-label={`Liên hệ qua Facebook – ${title}`}
											target={contactUrl.startsWith("https:") ? "_blank" : undefined} rel="noopener noreferrer">
											<span aria-hidden="true">f</span>
										</a>
									)}
									{zaloUrl && (
										<a className="tm-btn tm-enrollment__zalo" href={zaloUrl} target="_blank" rel="noopener noreferrer"
											aria-label={`Liên hệ qua Zalo – ${title}`}>
											Zalo
										</a>
									)}
								</div>
							</section>
						);
					})}
				</div>
			)}
		</div>
	);
}
