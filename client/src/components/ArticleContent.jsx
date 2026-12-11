import MathText from "./MathText";

// Tách nội dung thành tiêu đề (#, ##), danh sách (-) và đoạn văn
const parseBlocks = (content) => {
	const blocks = [];
	let list = null;

	for (const rawLine of String(content ?? "").split("\n")) {
		const line = rawLine.trim();
		if (line.startsWith("- ")) {
			if (!list) {
				list = { type: "list", items: [] };
				blocks.push(list);
			}
			list.items.push(line.slice(2));
			continue;
		}
		list = null;
		if (!line) continue;
		if (/^\$\$[\s\S]+\$\$$/.test(line))
			blocks.push({ type: "math", text: line });
		else if (line.startsWith("## ")) blocks.push({ type: "h3", text: line.slice(3) });
		else if (line.startsWith("# ")) blocks.push({ type: "h2", text: line.slice(2) });
		else blocks.push({ type: "p", text: line });
	}
	return blocks;
};

const ArticleContent = ({ content }) => (
	<div className="tm-prose">
		{parseBlocks(content).map((block, index) => {
			if (block.type === "math")
				return (
					<div key={index} className="tm-prose__math">
						<MathText>{block.text}</MathText>
					</div>
				);
			if (block.type === "list")
				return (
					<ul key={index}>
						{block.items.map((item, itemIndex) => (
							<li key={itemIndex}>
								<MathText>{item}</MathText>
							</li>
						))}
					</ul>
				);
			const Tag = block.type;
			return (
				<Tag key={index}>
					<MathText>{block.text}</MathText>
				</Tag>
			);
		})}
	</div>
);

export default ArticleContent;
