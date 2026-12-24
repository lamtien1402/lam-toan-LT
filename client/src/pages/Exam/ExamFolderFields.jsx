import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import "./examFolders.css";

export function ExamFolderFields({ grade, folders, value, onChange }) {
	const chapters = folders.chapters.filter((chapter) => chapter.grade === Number(grade));
	const chapter = chapters.find((item) => item._id === value.chapterId);
	return (
		<div className="exam-folder-fields">
			<label className="tm-field">
				<span className="tm-label">Chương</span>
				<select className="tm-input" value={value.chapterId || ""}
					disabled={folders.loading || Boolean(folders.error)}
					onChange={(event) => onChange({ chapterId: event.target.value, lessonId: "" })}>
					<option value="">Chưa xếp thư mục</option>
					{value.chapterId && !chapter && <option value={value.chapterId}>Chương đang chọn</option>}
					{chapters.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
				</select>
			</label>
			<label className="tm-field">
				<span className="tm-label">Bài</span>
				<select className="tm-input" value={value.lessonId || ""}
					disabled={!chapter}
					onChange={(event) => onChange({ ...value, lessonId: event.target.value })}>
					<option value="">Đề chung của chương</option>
					{chapter?.lessons.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
				</select>
			</label>
			{folders.error && <p role="alert" className="tm-meta">{folders.error}{" "}
				<button type="button" className="tm-textlink" onClick={folders.refresh}>Thử lại</button>
			</p>}
		</div>
	);
}

export function MoveExamDialog({ exam, folders, onClose, onSaved }) {
	const dialog = useRef(null);
	const [folder, setFolder] = useState(() => ({ chapterId: exam.chapterId || "", lessonId: exam.lessonId || "" }));
	const [saving, setSaving] = useState(false);
	useEffect(() => {
		if (!dialog.current.open) dialog.current.showModal();
	}, []);
	async function save(event) {
		event.preventDefault();
		setSaving(true);
		try {
			const { data } = await axiosClient.patch(`/exams/${exam._id}/folder`, folder);
			onSaved(exam._id, data);
			toast.success("Đã cập nhật thư mục đề thi");
			dialog.current?.close();
		} catch (error) {
			toast.error(getErrorMessage(error, "Không thể chuyển đề thi"));
		} finally {
			setSaving(false);
		}
	}
	return (
		<dialog ref={dialog} className="exam-folder-dialog" onClose={onClose} aria-labelledby="move-exam-title"
			onCancel={(event) => { if (saving) event.preventDefault(); }}>
			<form className="tm-stack" onSubmit={save}>
				<h2 className="tm-heading" id="move-exam-title">Xếp đề vào thư mục lớp {exam.grade}</h2>
				<p>{exam.title}</p>
				<ExamFolderFields grade={exam.grade} folders={folders} value={folder} onChange={setFolder} />
				<div className="tm-actions">
					<button className="tm-btn tm-btn--ghost" type="button" disabled={saving} onClick={() => dialog.current.close()}>Hủy</button>
					<button className="tm-btn tm-btn--primary" type="submit" disabled={saving || folders.loading || Boolean(folders.error)}>
						{saving ? "Đang lưu..." : "Lưu vị trí"}
					</button>
				</div>
			</form>
		</dialog>
	);
}

