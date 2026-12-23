import { useEffect, useId, useState } from "react";
import axiosClient from "../services/axiosClient";

export default function QuestionChapter({ grade, filter, refresh, ...props }) {
	const [chapters, setChapters] = useState([]);
	const id = useId();
	useEffect(() => {
		let active = true;
		axiosClient.get("/questions/chapters", { params: { grade } })
			.then(({ data }) => { if (active) setChapters(Array.isArray(data) ? data : []); })
			.catch(() => { if (active) setChapters([]); });
		return () => { active = false; };
	}, [grade, refresh]);

	const options = chapters.map((chapter) => <option value={chapter} key={chapter}>{chapter}</option>);
	if (filter) return (
		<select className="tm-input" aria-label="Lọc theo chương" {...props}>
			<option value="">Tất cả chương</option>
			{props.value && !chapters.includes(props.value) && <option>{props.value}</option>}
			{options}
		</select>
	);
	return (
		<>
			<input type="text" className="tm-input" list={id} maxLength={120}
				placeholder="Ví dụ: Chương 1" {...props} />
			<datalist id={id}>{options}</datalist>
		</>
	);
}
