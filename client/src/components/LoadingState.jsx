import LoadingClover from "./LoadingClover";

const LoadingState = ({ message = "Đang tải dữ liệu...", className = "" }) => (
	<div className={`tm-state tm-loading ${className}`.trim()} role="status" aria-live="polite">
		<LoadingClover />
		<span>{message}</span>
	</div>
);

export default LoadingState;
