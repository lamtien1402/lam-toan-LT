const VALID_TYPES = ["mcq", "tf", "short", "matching"];


const normalizePairsObject = (pairs) => {
	if (!pairs) return {};
	const entries =
		pairs instanceof Map ? Array.from(pairs.entries()) : Object.entries(pairs);
	const out = {};
	for (const [k, v] of entries) {
		out[String(k)] = String(v ?? "").trim().toUpperCase();
	}
	return out;
};

const normalizeShortAnswer = (shortAnswer) => {
	if (Array.isArray(shortAnswer)) {
		return shortAnswer.join("").replace(/\s+/g, "").toUpperCase();
	}
	return String(shortAnswer ?? "").replace(/\s+/g, "").toUpperCase();
};

const normalizeChapter = (value) => {
	if (typeof value !== "string") return value;
	const label = value.trim().replace(/\s+/g, " ");
	return label.replace(/^(?:chương\s*)?0*(\d+)$/i, "Chương $1");
};

const pickFields = ({
	type,
	content,
	image,
	options,
	correctAnswer,
	statements,
	shortAnswer,
	matching,
	explanation,
	topic,
	chapter,
	grade,
	difficulty,
}) => {
	const resolvedType = VALID_TYPES.includes(type) ? type : undefined;

	const fields = {
		...(resolvedType !== undefined ? { type: resolvedType } : {}),
		content,
		...(image !== undefined
			? { image: typeof image === "string" ? image.trim() : "" }
			: {}),
		explanation,
		topic,
		chapter: normalizeChapter(chapter),
		grade,
		difficulty,
	};

	if (resolvedType === "tf") {
		fields.statements = Array.isArray(statements)
			? statements.map((s) => ({
					key: s.key,
					text: String(s.text ?? "").trim(),
					answer: s.answer === "false" || s.answer === false ? "false" : "true",
				}))
			: statements;
		fields.options = undefined;
		fields.correctAnswer = undefined;
		fields.shortAnswer = undefined;
		fields.matching = undefined;
	} else if (resolvedType === "short") {
		fields.shortAnswer = normalizeShortAnswer(shortAnswer);
		fields.options = undefined;
		fields.correctAnswer = undefined;
		fields.statements = undefined;
		fields.matching = undefined;
	} else if (resolvedType === "matching") {
		fields.matching = matching
			? {
					leftItems: Array.isArray(matching.leftItems) ? matching.leftItems : [],
					rightItems: Array.isArray(matching.rightItems) ? matching.rightItems : [],
					pairs: normalizePairsObject(matching.pairs),
				}
			: matching;
		fields.options = undefined;
		fields.correctAnswer = undefined;
		fields.statements = undefined;
		fields.shortAnswer = undefined;
	} else if (resolvedType === "mcq") {
		fields.options = options;
		fields.correctAnswer = correctAnswer;
		fields.statements = undefined;
		fields.shortAnswer = undefined;
		fields.matching = undefined;
	} else {
		// Giữ tương thích khi update một phần không truyền type
		if (options !== undefined) fields.options = options;
		if (correctAnswer !== undefined) fields.correctAnswer = correctAnswer;
		if (statements !== undefined) fields.statements = statements;
		if (shortAnswer !== undefined) {
			fields.shortAnswer = normalizeShortAnswer(shortAnswer);
		}
		if (matching !== undefined) {
			fields.matching = {
				leftItems: Array.isArray(matching.leftItems) ? matching.leftItems : [],
				rightItems: Array.isArray(matching.rightItems) ? matching.rightItems : [],
				pairs: normalizePairsObject(matching.pairs),
			};
		}
	}

	return fields;
};

module.exports = { VALID_TYPES, normalizePairsObject, normalizeShortAnswer, normalizeChapter, pickFields };
