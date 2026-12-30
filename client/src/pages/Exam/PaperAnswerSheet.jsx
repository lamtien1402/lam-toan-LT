import { createContext, useContext, useRef, useState } from "react";
import "./paperExam.css";

const probePositions = [20, 35, 50, 65, 80];
const probes = probePositions.flatMap((y) =>
	probePositions.filter((x) => Math.hypot(x - 50, y - 50) <= 35).map((x) => ({ x, y })),
);
const digits = Array.from({ length: 10 }, (_, digit) => String(digit));
const shortSymbols = ["-", ",", ...digits];
const mcqLabels = ["A", "B", "C", "D"];
const tfLabels = ["a", "b", "c", "d"];
const SheetEraseMode = createContext(false);
const partLabels = {
	mcq: "Trắc nghiệm",
	tf: "Đúng / Sai",
	short: "Trả lời ngắn",
	matching: "Nối cột",
	essay: "Tự luận",
};
const extraPartNumbers = { matching: "IV", essay: "V" };

function Bubble({ label, mark, filled, disabled, onFill, onErase }) {
	const erasing = useContext(SheetEraseMode);
	const stroke = useRef(null);
	const [ink, setInk] = useState([]);

	function trace(event) {
		const current = stroke.current;
		if (!current || current.id !== event.pointerId || current.complete) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * 100;
		const y = ((event.clientY - rect.top) / rect.height) * 100;
		if (Math.hypot(x - 50, y - 50) > 50) {
			current.previous = null;
			return;
		}

		const previous = current.previous || { x, y };
		const dx = x - previous.x;
		const dy = y - previous.y;
		const length = dx * dx + dy * dy;
		probes.forEach((point, index) => {
			const t = length ? Math.max(0, Math.min(1, ((point.x - previous.x) * dx + (point.y - previous.y) * dy) / length)) : 0;
			if (Math.hypot(point.x - (previous.x + dx * t), point.y - (previous.y + dy * t)) <= 16)
				current.ink.add(index);
		});
		current.previous = { x, y };
		if (current.ink.size === probes.length) {
			current.complete = true;
			setInk([]);
			onFill();
		} else {
			setInk([...current.ink]);
		}
	}

	function finish(event) {
		if (stroke.current?.id !== event.pointerId) return;
		stroke.current = null;
		setInk([]);
	}

	return (
		<button type="button" className="tm-paper-bubble" disabled={disabled} aria-label={label}
			aria-pressed={filled} data-filled={filled}
			onPointerDown={(event) => {
				if (event.button !== 0 || stroke.current || filled || erasing) return;
				event.preventDefault();
				event.currentTarget.focus({ preventScroll: true });
				event.currentTarget.setPointerCapture(event.pointerId);
				stroke.current = { id: event.pointerId, ink: new Set(), complete: false, previous: null };
				trace(event);
			}}
			onPointerMove={trace}
			onPointerUp={(event) => { trace(event); finish(event); }}
			onPointerCancel={finish}
			onLostPointerCapture={finish}
			onKeyDown={(event) => {
				if (filled && onErase && ["Backspace", "Delete"].includes(event.key)) {
					event.preventDefault();
					onErase();
				}
			}}
			onClick={(event) => {
				if (erasing && filled) {
					onErase?.();
					return;
				}
				// Keyboard and assistive technology activation. Pointer clicks alone do not fill the bubble.
				if (!erasing && event.detail === 0 && !event.nativeEvent.pointerType && !filled) onFill();
			}}>
			{ink.length > 0 && <svg viewBox="0 0 100 100" aria-hidden="true">
				{ink.map((index) => <circle key={index} cx={probes[index].x} cy={probes[index].y} r="10" />)}
			</svg>}
			<span aria-hidden="true">{mark}</span>
		</button>
	);
}

function BubbleRow({ label, options, value, onChange }) {
	return (
		<div className="tm-paper-bubble-row">
			{options.map(({ value: option, label: mark }) => <Bubble key={option} mark={mark}
				label={`${label}, ${mark}`} filled={value === option} onFill={() => onChange(option)} onErase={() => onChange("")} />)}
			{value && <button type="button" className="tm-paper-erase" aria-label={`Tẩy ${label}`} onClick={() => onChange("")}>Tẩy</button>}
		</div>
	);
}

function setCell(cells, column, value, count) {
	return Array.from({ length: count }, (_, index) => index === column ? value : cells?.[index] || "");
}

function ShortGrid({ label, value = "", written, marked, onChange, onWrite, example = false }) {
	const marks = marked || Array.from(String(value).slice(0, 4));
	const text = example ? marks : written || [];
	return (
		<div className="tm-paper-short">
			<div className="tm-paper-numeric-row tm-paper-short__value">
				<span />
				{Array.from({ length: 4 }, (_, column) => (
					<input key={column} type="text" maxLength={1} autoComplete="off" value={text[column] || ""}
						aria-label={`${label}, ghi ký tự thứ ${column + 1}`}
						onChange={(event) => onWrite?.(setCell(text, column, event.target.value.replace(/[^0-9,.-]/g, "").slice(0, 1), 4))} />
				))}
			</div>
			{shortSymbols.map((symbol) => (
				<div className="tm-paper-numeric-row" key={symbol}>
					<span aria-hidden="true">{symbol === "-" ? "−" : symbol}</span>
					{Array.from({ length: 4 }, (_, column) => {
						if ((symbol === "-" && column !== 0) || (symbol === "," && (column === 0 || column === 3)))
							return <span key={column} />;
						return <Bubble key={column} label={`${label}, vị trí ${column + 1}, ${symbol}`}
							filled={marks[column] === symbol}
							onFill={() => onChange?.(setCell(marks, column, symbol, 4))}
							onErase={() => onChange?.(setCell(marks, column, "", 4))} />;
					})}
				</div>
			))}
		</div>
	);
}

function MarkerLine() {
	return <div className="tm-omr-markers" aria-hidden="true"><i /><i /><i /></div>;
}

function NumberGrid({ title, columns, example = "", written, marked, onWrite, onMark }) {
	const [localWritten, setLocalWritten] = useState([]);
	const [localMarked, setLocalMarked] = useState([]);
	const text = written || localWritten;
	const ink = marked || localMarked;

	return (
		<div className="tm-omr-number">
			<b>{title}</b>
			<div className="tm-omr-number__grid" style={{ "--omr-columns": columns }}>
				<span />
				{Array.from({ length: columns }, (_, column) => (
					<input key={column} type="text" inputMode="numeric" maxLength={1} autoComplete="off"
						aria-label={`${title}, ghi chữ số thứ ${column + 1}`} value={example[column] || text[column] || ""}
						onChange={(event) => (onWrite || setLocalWritten)(setCell(text, column, event.target.value.replace(/\D/g, "").slice(0, 1), columns))} />
				))}
				{digits.map((digit) => (
					<div className="tm-omr-number__line" key={digit}>
						<span aria-hidden="true">{digit}</span>
						{Array.from({ length: columns }, (_, column) => <Bubble key={column}
							label={`${title}, vị trí ${column + 1}, số ${digit}`} filled={(example[column] || ink[column]) === digit}
							onFill={() => (onMark || setLocalMarked)(setCell(ink, column, digit, columns))}
							onErase={() => (onMark || setLocalMarked)(setCell(ink, column, "", columns))} />)}
					</div>
				))}
			</div>
		</div>
	);
}

export function PaperMarkExample() {
	return (
		<fieldset className="tm-omr-examples" disabled aria-label="Ví dụ các ô đã tô">
			<div><b>Mã đề 0122</b><NumberGrid title="8. Mã đề thi" columns={4} example="0122" /></div>
			<div>
				<b>Phần I · Câu 1 chọn B</b>
				<div className="tm-omr-example-row">
					{mcqLabels.map((letter) => <Bubble key={letter} label={letter} mark={letter} filled={letter === "B"} />)}
				</div>
				<b>Phần II · Ý a) chọn Đúng</b>
				<div className="tm-omr-example-row">
					<Bubble label="Đúng" mark="Đ" filled />
					<Bubble label="Sai" mark="S" filled={false} />
				</div>
			</div>
			{["25", "-3,5", "0,25"].map((value) => (
				<div key={value}><b>Phần III · {value}</b><ShortGrid label={`Ví dụ ${value}`} value={value} example /></div>
			))}
		</fieldset>
	);
}

function SheetLine({ label, value = "", className, onChange }) {
	return (
		<label className={className}>
			<span>{label}</span>
			<input className="tm-omr-write" type="text" value={value} onChange={(event) => onChange(event.target.value)} maxLength={120} autoComplete="off" />
		</label>
	);
}

function SheetHeader({ title, student, sheet, onSheetChange }) {
	const details = { session: title, subject: "Toán", name: student, ...sheet.details };
	function field(key, label, className = "tm-omr-line") {
		return <SheetLine className={className} label={label} value={details[key]}
			onChange={(value) => onSheetChange((previous) => ({ ...previous, details: { ...previous.details, [key]: value } }))} />;
	}
	return (
		<header className="tm-omr-header">
			<div className="tm-omr-info">
				<h2>Phiếu trả lời trắc nghiệm</h2>
				{field("session", "Kỳ thi:", "tm-omr-session tm-omr-line")}
				<div className="tm-omr-exam">
					{field("subject", "Bài thi:")}
					{field("examDate", "Ngày thi:")}
				</div>
				<div className="tm-omr-details">
					<div className="tm-omr-signatures">
						<div><b>Điểm</b><div className="tm-omr-score-space" /></div>
						<div>Họ tên, chữ ký<br />của cán bộ coi thi 1</div>
						<div>Họ tên, chữ ký<br />của cán bộ coi thi 2</div>
					</div>
					<ol>
						<li>{field("council", "Hội đồng thi:")}</li>
						<li>{field("site", "Điểm thi:")}</li>
						<li>{field("room", "Phòng thi số:")}</li>
						<li>{field("name", "Họ và tên thí sinh:")}</li>
						<li>{field("birthDate", "Ngày sinh:")}</li>
						<li>{field("signature", "Chữ ký của thí sinh:")}</li>
					</ol>
				</div>
			</div>
			<NumberGrid title="7. Số báo danh" columns={8} written={sheet.writtenNumber} marked={sheet.markedNumber}
				onWrite={(writtenNumber) => onSheetChange((previous) => ({ ...previous, writtenNumber }))}
				onMark={(markedNumber) => onSheetChange((previous) => ({ ...previous, markedNumber }))} />
			<NumberGrid title="8. Mã đề thi" columns={4} marked={sheet.markedExamCode}
				onMark={(markedExamCode) => onSheetChange((previous) => ({ ...previous, markedExamCode }))} />
		</header>
	);
}

function QuestionNumber({ row, number, onJump, prefix = "" }) {
	const label = `${prefix}${number}`;
	return row && onJump
		? <button type="button" className="tm-paper-jump" title={`Xem câu ${row.number} trong đề`} onClick={() => onJump(row.index)}>{label}</button>
		: <strong>{label}</strong>;
}

function fixedSlots(count, pageSize) {
	return Array.from({ length: Math.max(pageSize, Math.ceil(count / pageSize) * pageSize) }, (_, index) => index);
}

export default function PaperAnswerSheet({ rows, student, title, onChange, onJump, disabled, hidden, sheet, onSheetChange, onShortChange }) {
	const [erasing, setErasing] = useState(false);
	const [zoom, setZoom] = useState(100);
	const [spareMarks, setSpareMarks] = useState({});
	const mcq = rows.filter(({ type }) => type === "mcq");
	const tf = rows.filter(({ type }) => type === "tf");
	const short = rows.filter(({ type }) => type === "short");
	const extraParts = [...new Set(rows.filter(({ type }) => !["mcq", "tf", "short"].includes(type)).map(({ type }) => type))];

	function markSlot(row, slot, value, groupKey) {
		if (row) onChange(row, value, groupKey);
		else setSpareMarks((previous) => ({ ...previous, [slot]: value }));
	}

	return (
		<aside id="exam-answer-sheet" className="tm-paper-sheet" aria-label="Phiếu trả lời giả lập" hidden={hidden}>
			<div className="tm-omr-tools">
				<p>Giữ chuột trái hoặc rê ngón tay để tô kín ô. Số câu bắt đầu lại ở mỗi phần. Ô dư không được chấm.</p>
				<div className="tm-omr-zoom" role="group" aria-label="Thu phóng phiếu">
					<button type="button" className="tm-btn tm-btn--ghost" aria-label="Thu nhỏ phiếu"
						disabled={zoom <= 60} onClick={() => setZoom((level) => Math.max(60, level - 10))}>−</button>
					<button type="button" className="tm-btn tm-btn--ghost" title="Về kích thước mặc định"
						aria-label={`Kích thước phiếu ${zoom} phần trăm. Về kích thước mặc định`}
						onClick={() => setZoom(100)}>{zoom}%</button>
					<button type="button" className="tm-btn tm-btn--ghost" aria-label="Phóng to phiếu"
						disabled={zoom >= 160} onClick={() => setZoom((level) => Math.min(160, level + 10))}>+</button>
				</div>
				<button type="button" className="tm-btn tm-btn--ghost" aria-pressed={erasing}
					disabled={disabled} onClick={() => setErasing((current) => !current)}>
					{erasing ? "Đang tẩy ô · Bấm để tô tiếp" : "Tẩy ô"}
				</button>
			</div>
			<SheetEraseMode.Provider value={erasing}>
			<fieldset className="tm-paper-sheet__fields tm-omr-page" style={{ "--paper-zoom": zoom / 100 }} disabled={disabled} data-erasing={erasing}>
				<MarkerLine />
				<SheetHeader title={title} student={student} sheet={sheet} onSheetChange={onSheetChange} />
				<MarkerLine />
				<div className="tm-omr-answer-area">
					<section className="tm-omr-section">
						<h3>Phần I</h3>
						<div className="tm-omr-mcq">
							{fixedSlots(mcq.length, 40).filter((index) => index % 10 === 0).map((start) => (
								<div key={start} className="tm-omr-block">
									<div className="tm-omr-mcq-line tm-omr-column-labels"><span />{mcqLabels.map((letter) => <b key={letter}>{letter}</b>)}</div>
									{Array.from({ length: 10 }, (_, offset) => {
										const index = start + offset;
										const row = mcq[index];
										const slot = `mcq-${index}`;
										const value = row ? row.value : spareMarks[slot];
										return (
											<div className="tm-omr-mcq-line" key={index} data-spare={!row}>
												<QuestionNumber row={row} number={index + 1} onJump={onJump} />
												{mcqLabels.map((letter) => <Bubble key={letter}
													label={`Phần I, câu ${index + 1}, ${letter}${row ? "" : ", ô không chấm"}`}
													filled={value === letter}
													onFill={() => markSlot(row, slot, letter)}
													onErase={() => markSlot(row, slot, "")} />)}
											</div>
										);
									})}
								</div>
							))}
						</div>
					</section>
					<section className="tm-omr-section">
						<h3>Phần II</h3>
						<div className="tm-omr-tf">
							{fixedSlots(tf.length, 8).filter((index) => index % 2 === 0).map((start) => (
								<div className="tm-omr-block tm-omr-tf-pair" key={start}>
									{[start, start + 1].map((index) => {
										const row = tf[index];
										return (
											<div className="tm-omr-tf-question" key={index}>
												<QuestionNumber row={row} number={index + 1} onJump={onJump} prefix="Câu " />
												<div className="tm-omr-tf-line tm-omr-column-labels"><span /><b>Đúng</b><b>Sai</b></div>
												{tfLabels.map((label, item) => {
													const group = row?.groups[item];
													const slot = `tf-${index}-${label}`;
													const options = group?.options ?? [{ value: "Đ" }, { value: "S" }];
													return <div className="tm-omr-tf-line" key={label}>
														<span>{label})</span>
														{options.map(({ value }, option) => <Bubble key={value}
															label={`Phần II, câu ${index + 1}, ý ${label}, ${option === 0 ? "Đúng" : "Sai"}${row ? "" : ", ô không chấm"}`}
															filled={(row ? group?.value : spareMarks[slot]) === value}
															disabled={Boolean(row && !group)}
															onFill={() => markSlot(row, slot, value, group?.key)}
															onErase={() => markSlot(row, slot, "", group?.key)} />)}
													</div>;
												})}
											</div>
										);
									})}
								</div>
							))}
						</div>
					</section>
					<section className="tm-omr-section">
						<h3>Phần III</h3>
						<div className="tm-omr-short">
							{fixedSlots(short.length, 6).map((index) => {
								const row = short[index];
								const slot = `short-${index}`;
								const cells = row ? sheet.short?.[row.key] : spareMarks[slot];
								const changeCells = (field, value) => {
									if (row) onShortChange(row, field, value);
									else setSpareMarks((previous) => ({ ...previous, [slot]: { ...previous[slot], [field]: value } }));
								};
								return <div className="tm-omr-block tm-omr-short-question" key={index}>
									<QuestionNumber row={row} number={index + 1} onJump={onJump} prefix="Câu " />
									<ShortGrid label={`Phần III, câu ${index + 1}${row ? "" : ", ô không chấm"}`}
										written={cells?.written} marked={cells?.marked}
										onWrite={(value) => changeCells("written", value)} onChange={(value) => changeCells("marked", value)} />
								</div>;
							})}
						</div>
					</section>
				</div>
				{extraParts.map((type) => (
					<section key={type} className="tm-paper-sheet__part">
						<h3>Phần {extraPartNumbers[type]} · {partLabels[type]}</h3>
						<div className="tm-paper-sheet__rows" data-type={type}>
							{rows.filter((row) => row.type === type).map((row, index) => (
								<div className="tm-paper-sheet__row" key={row.key}>
									<QuestionNumber row={row} number={index + 1} onJump={onJump} prefix="Câu " />
									{type === "essay" ? <label className="tm-paper-essay">
											<input type="checkbox" checked={row.value === "done"}
												onChange={(event) => onChange(row, event.target.checked ? "done" : "")} /> Đã làm trên giấy
										</label>
										: row.groups.map((group) => (
											<div className="tm-paper-answer-line" key={group.key}>
												{group.label && <b>{group.label}</b>}
												<BubbleRow label={`Câu ${row.number}${group.label ? `, ý ${group.label}` : ""}`}
													options={group.options} value={group.value}
													onChange={(value) => onChange(row, value, group.key)} />
											</div>
										))}
								</div>
							))}
						</div>
					</section>
				))}
				<MarkerLine />
			</fieldset>
			</SheetEraseMode.Provider>
		</aside>
	);
}
