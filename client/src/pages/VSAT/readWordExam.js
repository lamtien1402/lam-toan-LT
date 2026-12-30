import { unzipSync, strFromU8 } from "fflate";

const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const relations = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const questionHeading = /^\s*Câu(?: hỏi)?\s*(\d+)\s*[.:)]/i;
const maxFileSize = 20 * 1024 * 1024;

export async function readWordExam(file) {
	if (!/\.docx$/i.test(file.name) || file.size > maxFileSize)
		throw new Error("Chỉ nhận file Word .docx tối đa 20 MB.");

	let expandedSize = 0;
	const files = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: ({ name, originalSize }) => {
		if (!/^word\/(?:document\.xml|_rels\/document\.xml\.rels|media\/[^/]+)$/.test(name)) return false;
		expandedSize += originalSize;
		if (expandedSize > 40 * 1024 * 1024) throw new Error("Nội dung giải nén của file Word quá lớn.");
		return true;
	} });
	function xml(name) {
		if (!files[name]) return null;
		const document = new DOMParser().parseFromString(strFromU8(files[name]), "application/xml");
		if (document.querySelector("parsererror")) throw new Error("File Word có cấu trúc không hợp lệ.");
		return document;
	}

	const document = xml("word/document.xml");
	if (!document) throw new Error("Không tìm thấy nội dung đề trong file Word.");
	const relationshipFile = xml("word/_rels/document.xml.rels");
	const targets = new Map(Array.from(relationshipFile?.getElementsByTagName("Relationship") || [])
		.filter((item) => item.getAttribute("TargetMode") !== "External")
		.map((item) => [item.getAttribute("Id"), item.getAttribute("Target")]));
	const lines = [];
	const essayLines = [];
	const images = [];
	const counts = new Map();
	let current = null;
	let solution = false;
	let endSection = false;
	let essay = false;
	let waitingForQuestion = true;
	let ended = false;

	for (const paragraph of document.getElementsByTagNameNS(word, "p")) {
		const content = paragraph.getElementsByTagName("*");
		let line = "";
		const drawings = [];
		const flush = () => {
			const heading = line.match(questionHeading);
			const section = /^\s*phần\s+(?:[ivxlcdm]+|\d+)(?:[.:)]|\s|$)/i.test(line);
			if (/^\s*[-–—]*\s*hết\s*[-–—]*\s*$/i.test(line)) ended = true;
			if (ended) {
				line = "";
				drawings.length = 0;
				return;
			}
			if (section) {
				essay = /tự\s+luận/i.test(line);
				waitingForQuestion = true;
			}
			if (/^\s*(?:lời giải chi tiết\s*$|bảng đáp án\b|phần\s+[IVX\d]+(?:[.:)]|\s|$))/i.test(line)) {
				current = null;
				if (!/^\s*phần/i.test(line)) endSection = true;
			}
			if (heading && !endSection) {
				waitingForQuestion = false;
				current = Number(heading[1]);
				counts.set(current, (counts.get(current) || 0) + 1);
				solution = false;
			}
			if (/^\s*(?:lời giải(?: chi tiết)?|hướng dẫn giải|bài giải)\s*[:：]/i.test(line)) solution = true;
			for (const node of drawings) {
				const id = node.getAttributeNS(relations, node.localName === "blip" ? "embed" : "id");
				const target = targets.get(id);
				const path = target?.startsWith("/") ? target.slice(1) : `word/${target}`;
				const extension = path.match(/\.(png|jpe?g)$/i)?.[1].toLowerCase();
				const bytes = files[path];
				const image = bytes && extension
					? new File([bytes], `word-image.${extension}`, { type: extension === "png" ? "image/png" : "image/jpeg" })
					: null;
				images.push({ number: current, field: solution ? "explanationImageUrl" : "imageUrl", image, essay });
			}
			drawings.length = 0;
			if (!waitingForQuestion || section) (essay ? essayLines : lines).push(line);
			line = "";
		};
		for (const node of content) {
			if (["blip", "imagedata"].includes(node.localName)) drawings.push(node);
			if (node.namespaceURI === word && node.localName === "t") line += node.textContent;
			if (node.namespaceURI === word && node.localName === "tab") line += " ";
			if (node.namespaceURI === word && (node.localName === "br" || node.localName === "cr")) flush();
		}
		flush();
	}
	return { source: lines.join("\n").trim(), essaySource: essayLines.join("\n").trim(), images, counts };
}
