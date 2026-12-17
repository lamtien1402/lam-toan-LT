import { useEffect, useRef, useState } from "react";
import workerUrl from "../workers/pdf.worker.js?worker&url";
import LoadingState from "./LoadingState";
import axiosClient from "../services/axiosClient";
import { loadPdfJs } from "../services/pdfjsLoader";
import { getErrorMessage } from "../services/apiError";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const toPdfBytes = (data) => {
	if (data instanceof ArrayBuffer) return new Uint8Array(data);
	if (ArrayBuffer.isView(data))
		return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
	throw new Error("Định dạng file tải về không hợp lệ");
};

const getPdfLoadErrorMessage = (error) => {
	const serverMessage = error?.response?.data?.message;
	if (serverMessage) return serverMessage;

	const status = error?.status ?? error?.response?.status;
	if (status === 401)
		return "Phiên đăng nhập đã hết hạn. Em hãy đăng nhập lại rồi mở đề thi.";
	if (status === 403) return "Tài khoản hiện không có quyền xem đề thi này.";
	if (status === 404)
		return "Không tìm thấy file đề thi. Em hãy báo giáo viên kiểm tra lại đề.";
	if (status === 416)
		return "Trình duyệt không nhận được đủ dữ liệu PDF. Em hãy thử tải lại toàn bộ đề.";

	return getErrorMessage(
		error,
		"Kết nối tải đề có thể bị gián đoạn. Em hãy thử tải lại toàn bộ đề.",
	);
};

const ExamPdfPage = ({ pdf, pageNumber, width, zoom, scrollRoot, onRetry }) => {
	const pageRef = useRef(null);
	const canvasRef = useRef(null);
	const [pageSize, setPageSize] = useState(null);
	const [isNearViewport, setIsNearViewport] = useState(false);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		setFailed(false);
		pdf
			.getPage(pageNumber)
			.then((page) => {
				if (cancelled) return;
				const viewport = page.getViewport({ scale: 1 });
				setPageSize({ width: viewport.width, height: viewport.height });
			})
			.catch(() => {
				if (!cancelled) setFailed(true);
			});
		return () => {
			cancelled = true;
		};
	}, [pdf, pageNumber]);

	useEffect(() => {
		const pageElement = pageRef.current;
		const rootElement = scrollRoot.current;
		if (!pageElement || !rootElement || !("IntersectionObserver" in window)) {
			setIsNearViewport(true);
			return undefined;
		}

		const observer = new IntersectionObserver(
			(entries) =>
				setIsNearViewport(entries.some((entry) => entry.isIntersecting)),
			{ root: rootElement, rootMargin: "100% 0px" },
		);
		observer.observe(pageElement);
		return () => observer.disconnect();
	}, [scrollRoot]);

	useEffect(() => {
		if (!isNearViewport || !pageSize) return undefined;
		let cancelled = false;
		let renderTask;

		const renderPage = async () => {
			try {
				const page = await pdf.getPage(pageNumber);
				if (cancelled) return;

				const displayScale = Math.min((width * zoom) / pageSize.width, 3);
				const displayViewport = page.getViewport({ scale: displayScale });
				const maxPixelRatio = width < 768 && zoom === 1 ? 3 : 2;
				const pixelRatio = Math.max(
					2,
					Math.min(window.devicePixelRatio || 1, maxPixelRatio),
				);
				const renderViewport = page.getViewport({
					scale: displayScale * pixelRatio,
				});
				const canvas = canvasRef.current;
				if (!canvas) return;

				canvas.width = Math.ceil(renderViewport.width);
				canvas.height = Math.ceil(renderViewport.height);
				canvas.style.width = `${displayViewport.width}px`;
				canvas.style.height = `${displayViewport.height}px`;

				renderTask = page.render({
					canvas,
					viewport: renderViewport,
				});
				await renderTask.promise;
			} catch (error) {
				if (!cancelled && error?.name !== "RenderingCancelledException")
					setFailed(true);
			}
		};

		renderPage();
		return () => {
			cancelled = true;
			renderTask?.cancel();
		};
	}, [pdf, pageNumber, pageSize, width, zoom, isNearViewport]);

	const pageWidth = pageSize
		? Math.ceil(pageSize.width * Math.min((width * zoom) / pageSize.width, 3))
		: width * zoom;

	return (
		<article
			ref={pageRef}
			className="tm-exam-pdf-page"
			style={{
				width: `${pageWidth}px`,
				marginInline: zoom === 1 ? "auto" : 0,
			}}
			aria-label={`Trang ${pageNumber}`}>
			{failed ? (
				<div
					className="tm-exam-pdf-page__error"
					role="alert">
					<p>Không hiển thị được trang {pageNumber}.</p>
					<button
						type="button"
						className="tm-btn tm-btn--ghost"
						onClick={onRetry}>
						Tải lại đề
					</button>
				</div>
			) : (
				<div
					className="tm-exam-pdf-page__surface"
					style={{
						width: `${pageWidth}px`,
						aspectRatio: pageSize
							? `${pageSize.width} / ${pageSize.height}`
							: "210 / 297",
					}}>
					{isNearViewport && pageSize ? (
						<canvas ref={canvasRef} />
					) : (
						<div className="tm-exam-pdf-page__placeholder" />
					)}
				</div>
			)}
			<span className="tm-exam-pdf-page__number">Trang {pageNumber}</span>
		</article>
	);
};

const ExamPdfViewer = ({ examId, title }) => {
	const viewerRef = useRef(null);
	const [pdf, setPdf] = useState(null);
	const [width, setWidth] = useState(0);
	const [loading, setLoading] = useState(true);
	const [errorMessage, setErrorMessage] = useState("");
	const [reloadKey, setReloadKey] = useState(0);
	const [downloadProgress, setDownloadProgress] = useState(null);
	const [loadingMode, setLoadingMode] = useState("stream");
	const [zoom, setZoom] = useState(1);

	useEffect(() => {
		const viewer = viewerRef.current;
		if (!viewer) return undefined;

		const updateWidth = () =>
			setWidth(Math.max(0, Math.min(viewer.clientWidth - 16, 1024)));
		updateWidth();

		const observer = new ResizeObserver(updateWidth);
		observer.observe(viewer);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		let cancelled = false;
		let activeController = new AbortController();
		const apiBase = (axiosClient.defaults.baseURL || "/api").replace(/\/+$/, "");
		const token = localStorage.getItem("token");
		const endpoint = `/exams/${encodeURIComponent(examId)}/pdf`;
		let loadingTask;

		setLoading(true);
		setErrorMessage("");
		setPdf(null);
		setDownloadProgress(null);
		setLoadingMode(reloadKey === 0 ? "stream" : "full");

		const reportProgress = ({ loaded, total }) => {
			if (!cancelled && total > 0)
				setDownloadProgress(Math.min(100, Math.round((loaded / total) * 100)));
		};

		const destroyLoadingTask = async () => {
			if (!loadingTask) return;
			const task = loadingTask;
			loadingTask = null;
			try {
				await task.destroy();
			} catch {
				// Bỏ qua nếu task đã bị hủy
			}
		};

		const loadAsStream = async (pdfjs, attemptIndex) => {
			await destroyLoadingTask();
			setLoadingMode("stream");
			const cacheBuster = `retry=${reloadKey}&attempt=${attemptIndex}&_=${Date.now()}`;
			loadingTask = pdfjs.getDocument({
				url: `${apiBase}${endpoint}?${cacheBuster}`,
				httpHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
				timeout: 20000,
			});
			loadingTask.onProgress = reportProgress;
			return loadingTask.promise;
		};

		const loadAsBuffer = async (pdfjs, attemptIndex) => {
			await destroyLoadingTask();
			activeController.abort();
			activeController = new AbortController();
			setLoadingMode("full");
			setDownloadProgress(0);

			const { data } = await axiosClient.get(endpoint, {
				params: { retry: reloadKey, attempt: attemptIndex, _: Date.now() },
				responseType: "arraybuffer",
				timeout: 25000,
				signal: activeController.signal,
				headers: { "Cache-Control": "no-cache" },
				onDownloadProgress: reportProgress,
			});
			if (cancelled) return null;

			const bytes = toPdfBytes(data);
			if (bytes.byteLength === 0)
				throw new Error("File đề thi không có dữ liệu");

			loadingTask = pdfjs.getDocument({ data: bytes });
			loadingTask.onProgress = reportProgress;
			return loadingTask.promise;
		};

		const loadDocument = async () => {
			const maxAutoRetries = 2;
			let lastError = null;

			try {
				const pdfjs = await loadPdfJs();
				if (cancelled) return;
				pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

				for (let attempt = 0; attempt <= maxAutoRetries; attempt++) {
					if (cancelled) return;
					try {
						let doc = null;
						if (reloadKey === 0 && attempt === 0) {
							try {
								doc = await loadAsStream(pdfjs, attempt);
							} catch (streamError) {
								if (cancelled) return;
								const status =
									streamError?.status ?? streamError?.response?.status;
								if ([401, 403, 404].includes(status)) throw streamError;
								doc = await loadAsBuffer(pdfjs, attempt);
							}
						} else {
							doc = await loadAsBuffer(pdfjs, attempt);
						}

						if (!cancelled && doc) {
							setPdf(doc);
							setZoom(1);
							setErrorMessage("");
							return;
						}
					} catch (err) {
						if (cancelled) return;
						lastError = err;
						const status = err?.status ?? err?.response?.status;
						// Không retry tự động với lỗi xác thực / quyền / không tồn tại file
						if ([401, 403, 404].includes(status)) {
							throw err;
						}
						if (attempt < maxAutoRetries) {
							await sleep(650 * (attempt + 1));
						}
					}
				}

				if (lastError) throw lastError;
			} catch (error) {
				if (!cancelled) setErrorMessage(getPdfLoadErrorMessage(error));
			} finally {
				if (!cancelled) setLoading(false);
			}
		};

		loadDocument();

		return () => {
			cancelled = true;
			activeController.abort();
			void destroyLoadingTask();
		};
	}, [examId, reloadKey]);

	const retryLoading = () => {
		setLoading(true);
		setLoadingMode("full");
		setErrorMessage("");
		setDownloadProgress(null);
		setPdf(null);
		setZoom(1);
		setReloadKey((key) => key + 1);
	};

	const loadingMessage =
		downloadProgress === null
			? loadingMode === "full"
				? "Đang tải lại toàn bộ đề thi..."
				: "Đang tải đề thi..."
			: downloadProgress >= 100
				? "Đang xử lý file đề thi..."
				: `Đang tải đề thi... ${downloadProgress}%`;

	return (
		<div
			ref={viewerRef}
			className="tm-exam-pdf-viewer"
			aria-label={`Đề thi ${title}`}>
			<div
				className="tm-exam-pdf-viewer__toolbar"
				aria-label="Điều khiển thu phóng đề thi">
				<button
					type="button"
					className="tm-btn tm-btn--ghost"
					aria-label="Thu nhỏ đề thi"
					title="Thu nhỏ"
					disabled={zoom <= 1}
					onClick={() =>
						setZoom((value) => Math.max(1, +(value - 0.25).toFixed(2)))
					}>
					−
				</button>
				<span aria-live="polite">{Math.round(zoom * 100)}%</span>
				<button
					type="button"
					className="tm-btn tm-btn--ghost"
					aria-label="Phóng to đề thi"
					title="Phóng to"
					disabled={zoom >= 3}
					onClick={() =>
						setZoom((value) => Math.min(3, +(value + 0.25).toFixed(2)))
					}>
					+
				</button>
				<button
					type="button"
					className="tm-btn tm-btn--ghost tm-exam-pdf-viewer__reset"
					aria-label="Đưa đề thi vừa khung"
					onClick={() => setZoom(1)}
					disabled={zoom === 1}>
					Vừa khung
				</button>
			</div>
			{loading && <LoadingState message={loadingMessage} />}
			{errorMessage && (
				<div
					className="tm-exam-pdf-viewer__error"
					role="alert">
					<p>{errorMessage}</p>
					<p className="tm-meta">
						Đáp án đã chọn được giữ nguyên; đồng hồ vẫn chạy trong khi đề được
						tải lại.
					</p>
					<button
						type="button"
						className="tm-btn tm-btn--ghost"
						onClick={retryLoading}>
						Tải lại toàn bộ đề
					</button>
				</div>
			)}
			{pdf && width > 0 && (
				<div
					className="tm-exam-pdf-viewer__pages"
					style={{ alignItems: zoom === 1 ? "center" : "flex-start" }}>
					{Array.from({ length: pdf.numPages }, (_, index) => (
						<ExamPdfPage
							key={`${reloadKey}-${index + 1}`}
							pdf={pdf}
							pageNumber={index + 1}
							width={width}
							zoom={zoom}
							scrollRoot={viewerRef}
							onRetry={retryLoading}
						/>
					))}
				</div>
			)}
		</div>
	);
};

export default ExamPdfViewer;