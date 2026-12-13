const EDGE_PAGE_COUNT = 3;
const CURRENT_PAGE_RADIUS = 1;

const buildPageItems = (page, totalPages) => {
	const visiblePages = new Set();

	for (let current = 1; current <= Math.min(EDGE_PAGE_COUNT, totalPages); current++)
		visiblePages.add(current);

	for (
		let current = Math.max(1, page - CURRENT_PAGE_RADIUS);
		current <= Math.min(totalPages, page + CURRENT_PAGE_RADIUS);
		current++
	)
		visiblePages.add(current);

	for (
		let current = Math.max(1, totalPages - EDGE_PAGE_COUNT + 1);
		current <= totalPages;
		current++
	)
		visiblePages.add(current);

	const sortedPages = [...visiblePages].sort((left, right) => left - right);
	const items = [];

	sortedPages.forEach((current, index) => {
		if (index > 0) {
			const previous = sortedPages[index - 1];
			const gap = current - previous;
			if (gap === 2) items.push(previous + 1);
			else if (gap > 2) items.push(`ellipsis-${previous}-${current}`);
		}
		items.push(current);
	});

	return items;
};

const Pager = ({ page, totalPages, onChange, label = "Phân trang" }) => {
	const pageCount = Math.floor(Number(totalPages));
	if (!Number.isFinite(pageCount) || pageCount <= 1) return null;
	const currentPage = Math.min(Math.max(Math.floor(Number(page) || 1), 1), pageCount);
	const pageItems = buildPageItems(currentPage, pageCount);

	return (
		<nav
			className="tm-pager"
			aria-label={label}>
			<button
				type="button"
				className="tm-btn tm-btn--ghost tm-pager__button tm-pager__first"
				aria-label="Về trang đầu"
				title="Về trang đầu"
				disabled={currentPage <= 1}
				onClick={() => onChange(1)}>
				<span aria-hidden="true">«</span>
				<span className="tm-pager__label">Đầu</span>
			</button>
			<button
				type="button"
				className="tm-btn tm-btn--ghost tm-pager__button tm-pager__previous"
				aria-label="Về trang trước"
				title="Về trang trước"
				disabled={currentPage <= 1}
				onClick={() => onChange(currentPage - 1)}>
				<span aria-hidden="true">‹</span>
				<span className="tm-pager__label">Trước</span>
			</button>
			<div className="tm-pager__pages" role="group" aria-label="Chọn trang">
				{pageItems.map((item) =>
					typeof item === "number" ? (
						<button
							key={item}
							type="button"
							className="tm-btn tm-pager__button tm-pager__page"
							aria-label={`Trang ${item}`}
							aria-current={item === currentPage ? "page" : undefined}
							onClick={() => onChange(item)}>
							{item}
						</button>
					) : (
						<span key={item} className="tm-pager__ellipsis" aria-hidden="true">
							…
						</span>
					),
				)}
			</div>
			<button
				type="button"
				className="tm-btn tm-btn--ghost tm-pager__button tm-pager__next"
				aria-label="Đến trang sau"
				title="Đến trang sau"
				disabled={currentPage >= pageCount}
				onClick={() => onChange(currentPage + 1)}>
				<span className="tm-pager__label">Sau</span>
				<span aria-hidden="true">›</span>
			</button>
			<button
				type="button"
				className="tm-btn tm-btn--ghost tm-pager__button tm-pager__last"
				aria-label="Đến trang cuối"
				title="Đến trang cuối"
				disabled={currentPage >= pageCount}
				onClick={() => onChange(pageCount)}>
				<span className="tm-pager__label">Cuối</span>
				<span aria-hidden="true">»</span>
			</button>
		</nav>
	);
};

export default Pager;
