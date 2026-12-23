import { useEffect, useState } from "react";
import MathText from "../../components/MathText";
import Pager from "../../components/Pager";
import QuestionChapter from "../../components/QuestionChapter";
import { DIFFICULTY_LABELS } from "../../constants";
import useDebounced from "../../hooks/useDebounced";
import axiosClient from "../../services/axiosClient";
import { questionTypes } from "../VSAT/vsatSections";
import { bankTypes } from "./bankDraft";

const labels = Object.fromEntries(questionTypes.map(({ type, label }) => [bankTypes[type], label]));

export default function BankBrowser({ grade, selectedIds, onAdd, onRemove }) {
	const [filters, setFilters] = useState({ type: "", chapter: "", search: "", page: 1 });
	const query = useDebounced(filters, 220);
	const [result, setResult] = useState(null);
	const change = (key, value) => setFilters((current) => ({ ...current, page: 1, [key]: value }));
	useEffect(() => {
		let active = true;
		axiosClient.get("/questions", { params: { grade, ...query, limit: 20 } })
			.then(({ data }) => { if (active) setResult({ query, ...data }); })
			.catch(() => { if (active) setResult({ query, error: true }); });
		return () => { active = false; };
	}, [grade, query]);

	const list = result?.questions || [];
	const remaining = list.filter((q) => !selectedIds.has(q._id));
	return (
		<div className="bank-browser">
			<div className="tm-filters">
				<input type="search" className="tm-input" aria-label="Tìm nội dung trong ngân hàng"
					value={filters.search} onChange={(e) => change("search", e.target.value)}
					placeholder={`Tìm câu hỏi lớp ${grade}…`} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
				<QuestionChapter filter grade={grade} value={filters.chapter} onChange={(e) => change("chapter", e.target.value)} />
				<select className="tm-input" aria-label="Lọc theo dạng câu" value={filters.type} onChange={(e) => change("type", e.target.value)}>
					<option value="">Tất cả dạng câu</option>
					{Object.entries(labels).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
				</select>
			</div>
			{result?.query !== filters ? <p>Đang tải ngân hàng câu hỏi…</p>
				: result.error ? <p role="alert">Không tải được ngân hàng câu hỏi.</p>
				: !list.length ? <p>Không có câu hỏi phù hợp.</p> : (
					<>
						<div className="vsat-compose-bar">
							<span>{result.total} câu phù hợp</span>
							<button type="button" className="tm-btn tm-btn--ghost" disabled={!remaining.length}
								onClick={() => onAdd(remaining)}>Thêm tất cả câu chưa chọn trên trang này</button>
						</div>
						<div className="bank-results">
							{list.map((q) => (
								<label key={q._id}>
									<input type="checkbox" checked={selectedIds.has(q._id)}
										onChange={(e) => e.target.checked ? onAdd([q]) : onRemove(q._id)} />
									<span>
										<small>{[labels[q.type || "mcq"], q.chapter, DIFFICULTY_LABELS[q.difficulty]].filter(Boolean).join(" · ")}</small>
										<MathText>{q.content}</MathText>
									</span>
								</label>
							))}
						</div>
						<Pager page={filters.page} totalPages={result.totalPages} onChange={(page) => change("page", page)} />
					</>
				)}
		</div>
	);
}
