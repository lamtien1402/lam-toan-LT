import katex from "katex";
import { memo } from "react";

const MATH_PATTERN =
	/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$\n]+?)\$/g;

// Chữ thường đi qua React nên HTML trong nội dung luôn được escape
const renderText = (text, keyPrefix) =>
	text.split(/\*\*(.+?)\*\*/g).map((part, index) =>
		index % 2 === 1 ? (
			<strong key={`${keyPrefix}-${index}`}>{part}</strong>
		) : (
			part
		),
	);

const renderMath = (tex, displayMode) =>
	katex.renderToString(tex, {
		displayMode,
		throwOnError: false,
		strict: false,
		trust: false,
	});

// Hiển thị văn bản có công thức LaTeX ($...$, $$...$$, \(...\), \[...\])
const MathText = ({ children, className }) => {
	const text = String(children ?? "");
	const nodes = [];
	let last = 0;

	for (const match of text.matchAll(MATH_PATTERN)) {
		if (match.index > last)
			nodes.push(...renderText(text.slice(last, match.index), `t${last}`));
		const displayMode = match[1] !== undefined || match[2] !== undefined;
		const tex = match[1] ?? match[2] ?? match[3] ?? match[4];
		nodes.push(
			<span
				key={`m${match.index}`}
				dangerouslySetInnerHTML={{ __html: renderMath(tex, displayMode) }}
			/>,
		);
		last = match.index + match[0].length;
	}
	if (last < text.length) nodes.push(...renderText(text.slice(last), `t${last}`));

	return <span className={className}>{nodes}</span>;
};

export default memo(MathText);
