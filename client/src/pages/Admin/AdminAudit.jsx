import { useEffect, useState } from "react";
import LoadingState from "../../components/LoadingState";
import { ROLE_LABELS } from "../../constants";
import { getErrorMessage } from "../../services/apiError";
import axiosClient from "../../services/axiosClient";

const labels = {
	"users.password_reset": "Đặt lại mật khẩu",
	"users.deleted": "Xóa tài khoản",
	"user.role_changed": "Đổi vai trò",
	"user.status_changed": "Đổi trạng thái tài khoản",
	"exam.status_changed": "Đổi trạng thái đề thi",
	"exam.visibility_changed": "Đổi quyền thi của khách",
	"exam.content_changed": "Sửa nội dung câu hỏi",
	"exam.updated": "Sửa đề thi",
	"exam.results_reset": "Reset điểm đề thi",
	"exam.deleted": "Xóa đề thi",
	"vsat.updated": "Sửa đề VSAT",
	"vsat.deleted": "Xóa đề VSAT",
};
const dateFormat = new Intl.DateTimeFormat("vi-VN", {
	dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

function eventLabel(event) {
	if (event.action === "user.status_changed") return event.enabled ? "Mở khóa tài khoản" : "Khóa tài khoản";
	if (event.action === "exam.status_changed") return event.enabled ? "Mở đề thi" : "Đóng đề thi";
	if (event.action === "exam.visibility_changed") return event.enabled ? "Công khai đề thi" : "Ẩn đề thi khỏi khách";
	return labels[event.action] ?? "Thao tác quản trị";
}

export default function AdminAudit() {
	const [query, setQuery] = useState({ page: 1, revision: 0 });
	const [response, setResponse] = useState(null);
	const current = response?.query === query ? response : null;

	useEffect(() => {
		const request = new AbortController();
		axiosClient.get("/admin/audit-events", { params: { page: query.page }, signal: request.signal })
			.then(({ data }) => { if (!request.signal.aborted) setResponse({ query, data }); })
			.catch((error) => {
				if (!request.signal.aborted) setResponse({ query, error: getErrorMessage(error, "Chưa tải được nhật ký quản trị.") });
			});
		return () => request.abort();
	}, [query]);

	const changePage = (page) => setQuery((previous) => ({ ...previous, page }));

	return (
		<section className="tm-page">
			<header className="tm-pagehead"><h1 className="tm-title">Nhật ký quản trị</h1></header>
			{!current && <LoadingState message="Đang tải nhật ký quản trị…" />}
			{current?.error && <div className="tm-state" role="alert">
				<p>{current.error}</p>
				<button type="button" className="tm-btn tm-btn--ghost"
					onClick={() => setQuery((previous) => ({ ...previous, revision: previous.revision + 1 }))}>Thử lại</button>
			</div>}
			{current?.data?.events.length === 0 && <p className="tm-state">Chưa ghi nhận thao tác quản trị.</p>}
			{current?.data?.events.length > 0 && <ol className="tm-stack">
				{current.data.events.map((event) => (
					<li className="tm-sheet" key={event._id}>
						<div className="tm-pagehead">
							<strong>{eventLabel(event)}</strong>
							<time dateTime={event.createdAt}>{dateFormat.format(new Date(event.createdAt))}</time>
						</div>
						<div className="tm-meta">
							<span>{event.actor?.name ?? "Tài khoản quản trị"}</span>
							{Number.isInteger(event.count) && <span>{event.count} tài khoản</span>}
							{event.role && <span>{ROLE_LABELS[event.previousRole]} → {ROLE_LABELS[event.role]}</span>}
						</div>
						{event.targetIds?.length > 0 && <details>
							<summary>Mã đối tượng</summary>
							<p className="break-all">{event.targetIds.join(", ")}</p>
						</details>}
					</li>
				))}
			</ol>}
			{(query.page > 1 || current?.data?.hasNext) && <div className="tm-actions">
				<button type="button" className="tm-btn tm-btn--ghost" disabled={!current || query.page <= 1}
					onClick={() => changePage(query.page - 1)}>Trang trước</button>
				<span>Trang {query.page}</span>
				<button type="button" className="tm-btn tm-btn--ghost" disabled={!current?.data?.hasNext}
					onClick={() => changePage(query.page + 1)}>Trang sau</button>
			</div>}
		</section>
	);
}
