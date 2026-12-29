const LoadingState = ({ message = "Đang tải dữ liệu...", className = "" }) => (
	<div className={`tm-state tm-loading ${className}`.trim()} role="status" aria-live="polite">
		<span className="tm-loading__clover" aria-hidden="true">
			<i /><i /><i /><i /><b />
		</span>
		<span>{message}</span>
	</div>
);

export default LoadingState;
