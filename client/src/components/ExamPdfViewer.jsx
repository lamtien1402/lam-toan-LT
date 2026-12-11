import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import LoadingState from "./LoadingState";
import axiosClient from "../services/axiosClient";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const ExamPdfPage = ({ pdf, pageNumber, width, scrollRoot }) => {
	const pageRef = useRef(null);
	const canvasRef = useRef(null);
	const [pageSize, setPageSize] = useState(null);
	const [isNearViewport, setIsNearViewport] = useState(false);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		let cancelled = false;
		pdf.getPage(pageNumber)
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
			(entries) => setIsNearViewport(entries.some((entry) => entry.isIntersecting)),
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

				const displayScale = Math.min(width / pageSize.width, 2);
				const displayViewport = page.getViewport({ scale: displayScale });
				const maxPixelRatio = width < 768 ? 3 : 2;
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
	}, [pdf, pageNumber, pageSize, width, isNearViewport]);

	return (
		<article
			ref={pageRef}
			className="tm-exam-pdf-page"
			aria-label={`Trang ${pageNumber}`}>
			{failed ? (
				<p className="tm-exam-pdf-page__error">Không hiển thị được trang {pageNumber}.</p>
			) : (
				<div
					className="tm-exam-pdf-page__surface"
					style={{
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
	const [error, setError] = useState(false);
	const [reloadKey, setReloadKey] = useState(0);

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
		const apiBase = (axiosClient.defaults.baseURL || "/api").replace(/\/+$/, "");
		const token = localStorage.getItem("token");
		const task = pdfjs.getDocument({
			url: `${apiBase}/exams/${encodeURIComponent(examId)}/pdf`,
			httpHeaders: token ? { Authorization: `Bearer ${token}` } : undefined,
		});

		task.promise
			.then((document) => {
				if (!cancelled) setPdf(document);
			})
			.catch(() => {
				if (!cancelled) setError(true);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});

		return () => {
			cancelled = true;
			task.destroy();
		};
	}, [examId, reloadKey]);

	return (
		<div
			ref={viewerRef}
			className="tm-exam-pdf-viewer"
			aria-label={`Đề thi ${title}`}>
			{loading && <LoadingState message="Đang tải đề thi..." />}
			{error && (
				<div className="tm-exam-pdf-viewer__error" role="alert">
					<p>Không tải được đề thi. Em hãy thử lại.</p>
					<button
						type="button"
						className="tm-btn tm-btn--ghost"
						onClick={() => {
							setLoading(true);
							setError(false);
							setPdf(null);
							setReloadKey((key) => key + 1);
						}}>
						Thử lại
					</button>
				</div>
			)}
			{pdf && width > 0 && (
				<div className="tm-exam-pdf-viewer__pages">
					{Array.from({ length: pdf.numPages }, (_, index) => (
						<ExamPdfPage
							key={`${reloadKey}-${index + 1}`}
							pdf={pdf}
							pageNumber={index + 1}
							width={width}
							scrollRoot={viewerRef}
						/>
					))}
				</div>
			)}
		</div>
	);
};

export default ExamPdfViewer;
