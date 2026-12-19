const TF_KEYS = ["a", "b", "c", "d"];

const TYPE_BADGE = {
	tf: { label: "Đ/S", bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
	short: { label: "TLN", bg: "#fefce8", color: "#a16207", border: "#fef08a" },
	matching: { label: "Nối", bg: "#faf5ff", color: "#7e22ce", border: "#e9d5ff" },
};

const isAnswered = (q, chosen) => {
	const type = q?.type || "mcq";
	if (type === "tf") {
		if (!chosen || typeof chosen !== "object" || Array.isArray(chosen)) return false;
		return TF_KEYS.some((k) => chosen[k] === "true" || chosen[k] === "false");
	}
	if (type === "short") {
		return String(chosen ?? "").trim().length > 0;
	}
	if (type === "matching") {
		if (!chosen || typeof chosen !== "object" || Array.isArray(chosen)) return false;
		return Object.values(chosen).some((v) => String(v ?? "").trim() !== "");
	}
	return Boolean(chosen);
};

const getTfSubList = (q, chosen) => {
	const stmts =
		Array.isArray(q?.statements) && q.statements.length > 0
			? q.statements.map((s) => ({ key: s.key, text: s.text }))
			: TF_KEYS.map((k) => ({ key: k, text: "" }));

	const map =
		chosen && typeof chosen === "object" && !Array.isArray(chosen) ? chosen : {};

	return stmts.map((s) => {
		const val = map[s.key];
		const filled = val === "true" || val === "false";
		return {
			key: s.key,
			filled,
			label: val === "true" ? "Đ" : val === "false" ? "S" : "·",
		};
	});
};

const QuestionPalette = ({
	questions = [],
	answers = [],
	flaggedIds = [],
	currentIndex = 0,
	completedCount = 0,
	flaggedCount = 0,
	onSelectQuestion, // (index, subKey?) => void
}) => {
	const answerOf = (qId) =>
		answers.find((a) => a.questionId === qId)?.selectedOption ?? "";

	return (
		<aside
			id="exam-bank-tracker"
			style={{
				minHeight: 0,
				background: "#ffffff",
				borderRadius: "14px",
				border: "1px solid #cbd5e1",
				padding: "0.9rem",
				display: "flex",
				flexDirection: "column",
				boxShadow: "0 2px 8px rgba(15, 23, 42, 0.05)",
			}}>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between",
					gap: "0.4rem",
					paddingBottom: "0.65rem",
					marginBottom: "0.75rem",
					borderBottom: "1px solid #e2e8f0",
				}}>
				<h2
					style={{
						margin: 0,
						fontSize: "1rem",
						fontWeight: 800,
						color: "#0f172a",
					}}>
					Danh sách câu hỏi
				</h2>
				<div style={{ display: "flex", gap: "0.35rem" }}>
					{flaggedCount > 0 && (
						<span
							style={{
								fontSize: "0.76rem",
								fontWeight: 700,
								color: "#92400e",
								background: "#fef3c7",
								padding: "0.18rem 0.5rem",
								borderRadius: "999px",
							}}>
							Làm sau: {flaggedCount}
						</span>
					)}
					<span
						style={{
							fontSize: "0.8rem",
							fontWeight: 700,
							color: "#166534",
							background: "#dcfce7",
							padding: "0.18rem 0.55rem",
							borderRadius: "999px",
						}}>
						{completedCount}/{questions.length}
					</span>
				</div>
			</div>

			<div
				style={{
					flex: 1,
					minHeight: 0,
					overflowY: "auto",
					display: "flex",
					flexDirection: "column",
					gap: "0.5rem",
					paddingRight: "0.15rem",
				}}>
				{questions.map((q, index) => {
					const qId = q._id || index;
					const qType = q.type || "mcq";
					const chosen = answerOf(qId);
					const done = isAnswered(q, chosen);
					const isFlagged = flaggedIds.includes(String(qId));
					const isCurrent = index === currentIndex;
					const badge = TYPE_BADGE[qType] || null;

					const cardBorder = isCurrent
						? "2px solid #0f172a"
						: isFlagged
							? "1.5px solid #d97706"
							: done
								? "1.5px solid #166534"
								: "1px solid #e2e8f0";
					const cardBg = isCurrent
						? "#f8fafc"
						: isFlagged && !done
							? "#fffbeb"
							: "#ffffff";

					return (
						<div
							key={qId}
							style={{
								border: cardBorder,
								borderRadius: "10px",
								padding: "0.55rem 0.65rem",
								background: cardBg,
								display: "flex",
								flexDirection: "column",
								gap: "0.4rem",
							}}>
							<button
								type="button"
								onClick={() => onSelectQuestion(index)}
								style={{
									width: "100%",
									display: "flex",
									alignItems: "center",
									justifyContent: "space-between",
									gap: "0.4rem",
									background: "transparent",
									border: "none",
									padding: 0,
									cursor: "pointer",
									textAlign: "left",
								}}>
								<span
									style={{
										display: "inline-flex",
										alignItems: "center",
										gap: "0.35rem",
										flexWrap: "wrap",
									}}>
									<strong
										style={{
											fontSize: "0.9rem",
											color: done ? "#14532d" : "#0f172a",
										}}>
										Câu {index + 1}
									</strong>
									{badge && (
										<span
											style={{
												fontSize: "0.68rem",
												fontWeight: 700,
												padding: "0.06rem 0.38rem",
												borderRadius: "999px",
												background: badge.bg,
												color: badge.color,
												border: `1px solid ${badge.border}`,
											}}>
											{badge.label}
										</span>
									)}
									{isFlagged && (
										<span
											style={{
												fontSize: "0.68rem",
												fontWeight: 800,
												padding: "0.06rem 0.38rem",
												borderRadius: "999px",
												background: "#fef3c7",
												color: "#92400e",
												border: "1px solid #f59e0b",
											}}>
											Làm sau
										</span>
									)}
								</span>

								{qType === "mcq" && (
									<span
										style={{
											minWidth: "28px",
											height: "24px",
											padding: "0 0.35rem",
											borderRadius: "999px",
											display: "inline-flex",
											alignItems: "center",
											justifyContent: "center",
											fontSize: "0.78rem",
											fontWeight: 800,
											background: done ? "#166534" : "#f1f5f9",
											color: done ? "#ffffff" : "#64748b",
										}}>
										{chosen || "—"}
									</span>
								)}
							</button>

							{/* Đúng / Sai: xổ 4 ý a, b, c, d ngay bên dưới */}
							{qType === "tf" && (
								<div
									style={{
										display: "grid",
										gridTemplateColumns: "repeat(4, 1fr)",
										gap: "0.28rem",
									}}>
									{getTfSubList(q, chosen).map((sub) => (
										<button
											key={sub.key}
											type="button"
											onClick={() => onSelectQuestion(index, sub.key)}
											title={`Ý ${sub.key}: ${sub.filled ? sub.label : "Chưa chọn"}`}
											style={{
												padding: "0.24rem 0",
												borderRadius: "7px",
												border: sub.filled
													? "1.5px solid #166534"
													: "1px dashed #cbd5e1",
												background: sub.filled ? "#dcfce7" : "#f8fafc",
												color: sub.filled ? "#14532d" : "#64748b",
												fontSize: "0.76rem",
												fontWeight: 800,
												cursor: "pointer",
												lineHeight: 1.15,
											}}>
											<div>{sub.key}</div>
											<div style={{ fontSize: "0.68rem", opacity: 0.9 }}>
												{sub.label}
											</div>
										</button>
									))}
								</div>
							)}

							{/* Trả lời ngắn: hiện đáp án đã điền ngay bên dưới */}
							{qType === "short" && (
								<button
									type="button"
									onClick={() => onSelectQuestion(index)}
									style={{
										width: "100%",
										padding: "0.3rem 0.5rem",
										borderRadius: "7px",
										border: done
											? "1.5px solid #16a34a"
											: "1px dashed #cbd5e1",
										background: done ? "#f0fdf4" : "#f8fafc",
										color: done ? "#14532d" : "#94a3b8",
										fontSize: "0.82rem",
										fontWeight: done ? 700 : 500,
										textAlign: "left",
										whiteSpace: "nowrap",
										overflow: "hidden",
										textOverflow: "ellipsis",
										cursor: "pointer",
									}}>
									{done
										? `Đáp án: ${String(chosen).toUpperCase()}`
										: "Chưa điền đáp án"}
								</button>
							)}

							{/* Ghép cột: số cặp đã nối */}
							{qType === "matching" && (() => {
								const totalPairs = q.matching?.leftItems?.length || 0;
								const pairsMap =
									chosen && typeof chosen === "object" && !Array.isArray(chosen)
										? chosen
										: {};
								const filledPairs = Object.values(pairsMap).filter(
									(v) => String(v ?? "").trim() !== "",
								).length;
								return (
									<button
										type="button"
										onClick={() => onSelectQuestion(index)}
										style={{
											width: "100%",
											padding: "0.28rem 0.5rem",
											borderRadius: "7px",
											border:
												filledPairs > 0
													? "1px solid #86efac"
													: "1px dashed #cbd5e1",
											background: filledPairs > 0 ? "#f0fdf4" : "#f8fafc",
											color: filledPairs > 0 ? "#14532d" : "#64748b",
											fontSize: "0.78rem",
											fontWeight: 700,
											textAlign: "left",
											cursor: "pointer",
										}}>
										Đã nối: {filledPairs}
										{totalPairs > 0 ? `/${totalPairs}` : ""} cặp
									</button>
								);
							})()}
						</div>
					);
				})}
			</div>
		</aside>
	);
};

export default QuestionPalette;