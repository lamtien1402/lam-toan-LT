const Pager = ({ page, totalPages, onChange, label = "Phân trang" }) => {
	if (totalPages <= 1) return null;
	return (
		<nav
			className="tm-pager"
			aria-label={label}>
			<button
				type="button"
				className="tm-btn tm-btn--ghost"
				disabled={page <= 1}
				onClick={() => onChange(page - 1)}>
				Trang trước
			</button>
			<span>
				Trang {page} / {totalPages}
			</span>
			<button
				type="button"
				className="tm-btn tm-btn--ghost"
				disabled={page >= totalPages}
				onClick={() => onChange(page + 1)}>
				Trang sau
			</button>
		</nav>
	);
};

export default Pager;
