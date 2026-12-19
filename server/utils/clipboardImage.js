const DEFAULT_MAX_BYTES = 450 * 1024; // ~450 KB: giữ nguyên để không mất nét
const DEFAULT_MAX_DIMENSION = 1800;

const readFileAsDataUrl = (file) =>
	new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () =>
			typeof reader.result === "string"
				? resolve(reader.result)
				: reject(new Error("Không đọc được dữ liệu ảnh"));
		reader.onerror = () => reject(reader.error || new Error("Lỗi đọc ảnh"));
		reader.readAsDataURL(file);
	});

const loadImageElement = (src) =>
	new Promise((resolve, reject) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error("Không tải được ảnh"));
		img.src = src;
	});

const canvasToBlob = (canvas, mimeType, quality) =>
	new Promise((resolve) => {
		canvas.toBlob((blob) => resolve(blob), mimeType, quality);
	});

const estimateBase64Bytes = (dataUrl) => {
	const base64 = String(dataUrl).split(",")[1] || "";
	return Math.ceil((base64.length * 3) / 4);
};

export async function prepareClipboardImage(file, options = {}) {
	const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
	const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;

	const originalDataUrl = await readFileAsDataUrl(file);
	const fileSize = file.size || estimateBase64Bytes(originalDataUrl);

	if (fileSize <= maxBytes) {
		return {
			dataUrl: originalDataUrl,
			file,
			compressed: false,
		};
	}

	const img = await loadImageElement(originalDataUrl);
	const ratio = Math.min(
		1,
		maxDimension / Math.max(img.width || 1, img.height || 1),
	);
	const targetW = Math.max(1, Math.round(img.width * ratio));
	const targetH = Math.max(1, Math.round(img.height * ratio));

	const canvas = document.createElement("canvas");
	canvas.width = targetW;
	canvas.height = targetH;

	const ctx = canvas.getContext("2d");
	if (!ctx) {
		return { dataUrl: originalDataUrl, file, compressed: false };
	}

	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(img, 0, 0, targetW, targetH);

	const candidates =
		file.type === "image/png"
			? [
					{ mime: "image/png", quality: undefined },
					{ mime: "image/webp", quality: 0.92 },
					{ mime: "image/jpeg", quality: 0.88 },
				]
			: [
					{ mime: "image/webp", quality: 0.9 },
					{ mime: "image/jpeg", quality: 0.86 },
					{ mime: "image/jpeg", quality: 0.8 },
				];

	let bestBlob = null;
	let bestMime = file.type || "image/png";

	for (const candidate of candidates) {
		const blob = await canvasToBlob(canvas, candidate.mime, candidate.quality);
		if (!blob) continue;

		if (!bestBlob || blob.size < bestBlob.size) {
			bestBlob = blob;
			bestMime = candidate.mime;
		}
		if (blob.size <= maxBytes) {
			bestBlob = blob;
			bestMime = candidate.mime;
			break;
		}
	}

	if (!bestBlob || bestBlob.size >= fileSize) {
		return { dataUrl: originalDataUrl, file, compressed: false };
	}

	const ext =
		bestMime === "image/png"
			? "png"
			: bestMime === "image/webp"
				? "webp"
				: "jpg";
	const baseName = (file.name || "clipboard-formula").replace(/\.[^.]+$/, "");
	const nextFile = new File([bestBlob], `${baseName}.${ext}`, {
		type: bestMime,
	});
	const nextDataUrl = await readFileAsDataUrl(nextFile);

	return {
		dataUrl: nextDataUrl,
		file: nextFile,
		compressed: true,
	};
}

export function extractImageFromClipboard(clipboardData) {
	const items = clipboardData?.items;
	if (!items) return null;
	for (const item of items) {
		if (item.type && item.type.startsWith("image/")) {
			const file = item.getAsFile();
			if (file) return file;
		}
	}
	return null;
}