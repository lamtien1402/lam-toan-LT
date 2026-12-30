import { useEffect, useState } from "react";

const secondsRemaining = (deadline) => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

export default function ExamCountdown({ deadline, onExpire, style }) {
	const [seconds, setSeconds] = useState(() => secondsRemaining(deadline));

	useEffect(() => {
		let expired = false;
		const update = () => {
			if (expired) return;
			const remaining = secondsRemaining(deadline);
			setSeconds(remaining);
			if (remaining === 0) {
				expired = true;
				clearInterval(interval);
				onExpire();
			}
		};
		const interval = setInterval(update, 1000);
		const onReturn = () => { if (!document.hidden) update(); };
		document.addEventListener("visibilitychange", onReturn);
		return () => {
			clearInterval(interval);
			document.removeEventListener("visibilitychange", onReturn);
		};
	}, [deadline, onExpire]);

	return (
		<div role="timer" style={style} className={`tm-timer${seconds <= 300 ? " tm-timer--urgent" : ""} tm-exam-pdf__timer`}>
			<span className="tm-timer__value">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
		</div>
	);
}
