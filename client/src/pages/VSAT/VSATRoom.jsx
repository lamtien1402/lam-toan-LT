import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import ExamSectionLabel from "../../components/ExamSectionLabel";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { confirmDialog } from "../../services/dialogs";
import { getParts } from "./vsatSections";
import { answerProgress, changeAnswer, newAnswers, readAnswer } from "./vsatProgress";
import VSATQuestion from "./VSATQuestion";
import "./vsatRoom.css";

const mobileQuery = "(max-width: 768px)";
const questionOrderVersion = 2;
const formatTimer = (n) => [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");

function loadSession(key, sections) {
	try {
		const saved = JSON.parse(sessionStorage.getItem(key));
		if (!saved || saved.questionOrderVersion === questionOrderVersion) return saved || {};

		// Đáp án lưu theo dạng; chỉ đổi số câu đang mở và các câu đánh dấu từ thứ tự cũ.
		const tfCount = sections.trueFalse?.length ?? 0;
		const matchingCount = sections.matching?.length ?? 0;
		const mcqCount = (sections.mcqGroups || []).reduce((count, group) => count + (group.questions?.length ?? 0), 0);
		const remap = (number) => {
			if (!Number.isInteger(number) || number <= tfCount) return number;
			if (number <= tfCount + matchingCount) return number + mcqCount;
			if (number <= tfCount + matchingCount + mcqCount) return number - matchingCount;
			return number;
		};
		return { ...saved, active: remap(saved.active), flags: (saved.flags || []).map(remap) };
	} catch {
		return {};
	}
}

// Việc đếm giây không cần dựng lại toàn bộ công thức trong đề.
function Countdown({ remaining, onExpire }) {
	const [seconds, setSeconds] = useState(remaining);
	useEffect(() => {
		const timer = setInterval(() => {
			const left = remaining();
			setSeconds(left);
			if (left === 0) {
				clearInterval(timer);
				onExpire();
			}
		}, 1000);
		return () => clearInterval(timer);
	}, [remaining, onExpire]);
	return <time className={seconds <= 300 ? "is-low" : ""} aria-label="Thời gian còn lại">{formatTimer(seconds)}</time>;
}

function Navigation({ rows, active, goTo, flags, mobile, completed, submit, disabled }) {
	const current = useRef(null);
	useEffect(() => {
		current.current?.scrollIntoView({ block: "nearest", inline: "center" });
	}, [active, mobile]);
	return (
		<nav className="vsat-nav" aria-label="Điều hướng câu hỏi">
			<div className="vsat-nav-head">
				<strong>{mobile ? `Câu ${active}/${rows.length}` : "Danh sách câu hỏi"}</strong>
				<span>{flags.length > 0 && `★ Làm sau ${flags.length} · `}Đã làm {completed}/{rows.length}</span>
			</div>
			<div className="vsat-nav-list">
				{rows.map(({ number, label, progress }) => {
					const marked = flags.includes(number);
					const status = progress.complete ? "đã trả lời đủ" : progress.empty ? "chưa làm" : "chưa trả lời đủ";
					return (
						<button key={number} type="button" onClick={() => goTo(number)}
							aria-current={active === number ? "step" : undefined}
							ref={active === number ? current : null} data-complete={progress.complete} data-flag={marked}
							aria-label={`Câu ${number}, ${label}, ${status}${marked ? ", làm sau" : ""}`}>
							<b>{marked && "★ "}{number}</b>
						</button>
					);
				})}
			</div>
			{mobile ? (
				<div className="vsat-nav-actions">
					<button type="button" className="tm-btn tm-btn--ghost" disabled={active <= 1}
						onClick={() => goTo(active - 1)}>← Câu trước</button>
					{active < rows.length
						? <button type="button" className="tm-btn tm-btn--primary" onClick={() => goTo(active + 1)}>Câu kế →</button>
						: <button type="button" className="tm-btn tm-btn--primary" disabled={disabled} onClick={submit}>Nộp bài</button>}
				</div>
			) : null}
		</nav>
	);
}

export default function VSATRoom({ exam, attempt, listPath, topicQuery, isTest }) {
	const navigate = useNavigate();
	const path = `/vsat/${exam._id}`;
	const cacheKey = `vsat:attempt:${attempt._id}`;
	const [session] = useState(() => loadSession(cacheKey, exam.sections));
	const [answers, setAnswers] = useState(() => ({ ...newAnswers(), ...(session.pending || attempt.answers) }));
	const [flags, setFlags] = useState(session.flags || []);
	const [active, setActive] = useState(session.active || 1);
	const [auto, setAuto] = useState(session.auto ?? true);
	const scrollTarget = useRef(session.active || 1);
	const [mobile, setMobile] = useState(() => window.matchMedia(mobileQuery).matches);
	const [saving, setSaving] = useState(session.pending ? "saving" : "saved");
	const [submitting, setSubmitting] = useState(false);
	const [deadline] = useState(() => attempt.remainingSeconds != null
		? Date.now() + attempt.remainingSeconds * 1000
		: new Date(attempt.startedAt).getTime() + exam.durationMinutes * 60000);
	const remaining = useCallback(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)), [deadline]);
	const [expired, setExpired] = useState(false);
	const main = useRef(null);
	const advance = useRef(null);
	const latest = useRef(answers);
	const queue = useRef(Promise.resolve());
	const submittingRef = useRef(false);
	const confirmingRef = useRef(false);
	const parts = useMemo(() => getParts(exam.sections), [exam.sections]);
	const rows = useMemo(() => parts.flatMap((part) => part.rows.map((row) => ({
		...row, progress: answerProgress(row, readAnswer(row, answers)),
	}))), [answers, parts]);
	const completed = rows.filter((row) => row.progress.complete).length;

	useEffect(() => {
		const media = window.matchMedia(mobileQuery);
		const resize = () => { clearTimeout(advance.current); setMobile(media.matches); };
		media.addEventListener("change", resize);
		return () => {
			media.removeEventListener("change", resize);
			clearTimeout(advance.current);
		};
	}, []);

	useEffect(() => {
		if (mobile) {
			main.current?.scrollTo({ top: 0 });
			scrollTarget.current = active;
			return;
		}
		else if (scrollTarget.current === active && active !== 1)
			document.getElementById(`vsat-item-${active}`)?.scrollIntoView({ block: "start" });
		else if (scrollTarget.current === 1) main.current?.scrollTo({ top: 0 });
		scrollTarget.current = null;
	}, [active, mobile]);

	// Chỉ phục hồi phần chưa gửi lên máy chủ, tách theo mã lượt thi V-SAT.
	useEffect(() => {
		if (submittingRef.current) return;
		try {
			sessionStorage.setItem(cacheKey, JSON.stringify({
				questionOrderVersion, active, auto, flags,
				pending: saving === "saved" ? undefined : answers,
			}));
		} catch { /* Vẫn lưu trên máy chủ khi trình duyệt chặn bộ nhớ. */ }
	}, [cacheKey, active, auto, flags, answers, saving]);

	useEffect(() => {
		if (saving !== "saving" || submitting) return;
		const timer = setTimeout(() => {
			queue.current = queue.current.then(async () => {
				if (latest.current !== answers || submittingRef.current) return;
				try {
					await axiosClient.put(`${path}/attempt`, { attemptId: attempt._id, answers });
					if (latest.current === answers) setSaving("saved");
				} catch {
					if (latest.current === answers) setSaving("error");
				}
			});
		}, 400);
		return () => clearTimeout(timer);
	}, [answers, attempt._id, path, saving, submitting]);

	const submit = useCallback(async () => {
		if (submittingRef.current) return;
		submittingRef.current = true;
		setSubmitting(true);
		clearTimeout(advance.current);
		try {
			const { data } = await axiosClient.post(`${path}/submit`, { attemptId: attempt._id, answers: latest.current });
			try { sessionStorage.removeItem(cacheKey); } catch { /* Không có bộ nhớ phiên. */ }
			navigate(`/vsat/results/${data.attemptId}${topicQuery}`, { replace: true });
		} catch (error) {
			submittingRef.current = false;
			setSubmitting(false);
			toast.error(getErrorMessage(error, "Chưa nộp được bài. Hãy thử nộp lại."));
		}
	}, [attempt._id, cacheKey, navigate, path, topicQuery]);

	const expire = useCallback(() => {
		setExpired(true);
		if (confirmingRef.current) Swal.close();
		submit();
	}, [submit]);

	async function confirmSubmit() {
		if (submittingRef.current || confirmingRef.current) return;
		clearTimeout(advance.current);
		if (isTest) return submit();
		const duplicateMatches = rows.flatMap((row) => {
			if (row.type !== "matching") return [];
			const value = readAnswer(row, answers) || {};
			const byChoice = new Map();
			Object.entries(value).forEach(([index, choice]) => {
				if (!choice) return;
				const items = byChoice.get(choice) || [];
				items.push(Number(index));
				byChoice.set(choice, items);
			});
			const repeated = [...byChoice.entries()].filter(([, items]) => items.length > 1);
			return repeated.length ? [{ number: row.number, repeated }] : [];
		});
		if (duplicateMatches.length) {
			const details = duplicateMatches.map(({ number, repeated }) =>
				`Câu ${number}: ${repeated.map(([choice, items]) =>
					`đáp án ${choice} đang được chọn cho ý ${items.map((index) => index + 1).join(" và ý ")}`
				).join("; ")}`
			).join("\n");
			confirmingRef.current = true;
			try {
				const confirmed = await confirmDialog({
					title: "Có đáp án nối bị trùng",
					text: `${details}\n\nBạn muốn kiểm tra lại hay vẫn nộp bài?`,
					confirmText: "Vẫn nộp bài",
					icon: "warning",
				});
				if (!confirmed) return;
			} finally {
				confirmingRef.current = false;
			}
		}
		const pending = rows.length - completed;
		if (!remaining() || pending === 0) {
			submit();
			return;
		}

		confirmingRef.current = true;
		try {
			const confirmed = await confirmDialog({
				title: "Bạn chưa hoàn thành bài làm",
				text: `Còn ${pending} câu chưa hoàn thành. Bạn vẫn muốn nộp bài?`,
				confirmText: "Vẫn nộp bài",
				icon: "question",
			});
			if (confirmed) submit();
		} finally {
			confirmingRef.current = false;
		}
	}

	function goTo(number) {
		clearTimeout(advance.current);
		scrollTarget.current = number;
		if (number === active) {
			if (mobile) main.current?.scrollTo({ top: 0 });
			else document.getElementById(`vsat-item-${number}`)?.scrollIntoView({ block: "start" });
		}
		setActive(number);
	}

	function choose(row, value, item) {
		if (submittingRef.current || remaining() === 0) return;
		clearTimeout(advance.current);
		const next = changeAnswer(latest.current, row, value, item);
		latest.current = next;
		setAnswers(next);
		setSaving("saving");
		const finished = answerProgress(row, readAnswer(row, next)).complete;
		if (auto && row.type !== "shortAnswer" && finished && row.number < rows.length) {
			advance.current = setTimeout(() => goTo(row.number + 1), 260);
		}
	}

	const renderRow = (row) => {
		const { number } = row;
		const marked = flags.includes(number);
		return (
			<div id={`vsat-item-${number}`} key={number} className="vsat-room-item" data-type={row.type} data-current={number === active}>
				{mobile && <ExamSectionLabel as="h2" type={row.type} part={`Phần ${row.roman}`} title={row.label} compact />}
				<VSATQuestion row={row} value={readAnswer(row, answers)} single={mobile} roundTrueFalse
					onFocus={() => { clearTimeout(advance.current); setActive(number); }}
					onAnswer={(value, item) => choose(row, value, item)}
					onNext={auto && number < rows.length ? () => goTo(number + 1) : undefined}
					actions={<button type="button" className="vsat-mark" aria-pressed={marked} onClick={() => {
						clearTimeout(advance.current);
						setFlags((prev) => marked ? prev.filter((n) => n !== number) : [...prev, number]);
					}}>{marked ? "★ Làm sau" : "☆ Làm sau"}</button>} />
			</div>
		);
	};

	return createPortal(
		<div className="vsat-room">
			<header className="vsat-room-top">
				<Link to={listPath} aria-label="Về danh sách đề V-SAT">← {mobile ? "" : "V-SAT"}</Link>
				<strong className="vsat-room-title" title={exam.title}>{exam.title}</strong>
				{saving === "error" ? <button className="vsat-retry" onClick={() => setSaving("saving")}>Lưu lại</button>
					: <span className="vsat-room-save" role="status">{saving === "saving" ? "Đang lưu" : "Đã lưu"}</span>}
				<button className="vsat-room-auto" type="button" aria-pressed={auto}
					onClick={() => { clearTimeout(advance.current); setAuto(!auto); }}>
					Tự qua câu {auto ? "✓" : ""}
				</button>
				<Countdown remaining={remaining} onExpire={expire} />
				<button type="button" className="tm-btn tm-btn--primary" disabled={submitting}
					onClick={confirmSubmit}>{submitting ? "Đang nộp…" : "Nộp bài"}</button>
			</header>
			<div className="vsat-room-body">
				<main className="vsat-paper" ref={main} inert={submitting || expired}>
					{mobile ? renderRow(rows[active - 1]) : parts.map((part) => (
						<section key={part.type}>
							<ExamSectionLabel as="h2" type={part.type} part={`Phần ${part.roman}`} title={part.label} count={part.rows.length} />
							{part.rows.map(renderRow)}
						</section>
					))}
				</main>
				<Navigation {...{ rows, active, flags, mobile, completed, goTo }}
					disabled={submitting} submit={confirmSubmit} />
			</div>
		</div>, document.body,
	);
}
