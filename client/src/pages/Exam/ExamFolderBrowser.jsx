import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";
import { emptyFolder } from "./useExamFolders";
import "./examFolders.css";

function FolderNameForm({ action, chapter, lesson, grade, onSaved, onCancel }) {
	const [name, setName] = useState(action === "rename" ? (lesson?.name ?? chapter.name) : "");
	const [saving, setSaving] = useState(false);
	async function save(event) {
		event.preventDefault();
		setSaving(true);
		try {
			const base = "/exams/folders";
			let response;
			if (action === "rename") {
				const url = lesson ? `${base}/${chapter._id}/lessons/${lesson._id}` : `${base}/${chapter._id}`;
				response = await axiosClient.patch(url, { name });
			} else if (chapter) {
				response = await axiosClient.post(`${base}/${chapter._id}/lessons`, { name });
			} else {
				response = await axiosClient.post(base, { grade: Number(grade), name });
			}
			onSaved(response.data);
			toast.success(action === "rename" ? "Đã đổi tên thư mục" : "Đã tạo thư mục");
		} catch (error) {
			toast.error(getErrorMessage(error, "Không lưu được thư mục"));
		} finally {
			setSaving(false);
		}
	}
	return <form className="exam-folder-name-form" onSubmit={save}>
		<label className="tm-field">
			<span className="tm-label">{action === "rename" ? "Tên mới" : chapter ? "Tên bài" : "Tên chương"}</span>
			<input className="tm-input" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
		</label>
		<button className="tm-btn tm-btn--primary" type="submit" disabled={saving || !name.trim()}>{saving ? "Đang lưu..." : "Lưu"}</button>
		<button className="tm-btn tm-btn--ghost" type="button" disabled={saving} onClick={onCancel}>Hủy</button>
	</form>;
}

export default function ExamFolderBrowser({ grade, folders, selection, selectFolder, exams, isAdmin }) {
	const [action, setAction] = useState("");
	const chapters = folders.chapters.filter((item) => item.grade === Number(grade));
	const chapter = chapters.find((item) => item._id === selection.chapterId);
	const lesson = chapter?.lessons.find((item) => item._id === selection.lessonId);
	const children = lesson ? [] : chapter ? chapter.lessons : chapters;
	const navigateFolder = (folder) => { setAction(""); selectFolder(folder); };
	const newExam = new URLSearchParams({ grade, chapterId: chapter?._id || "", lessonId: lesson?._id || "" });
	const count = (item) => exams.filter((exam) => chapter ? exam.lessonId === item._id && exam.chapterId === chapter._id : exam.chapterId === item._id).length;
	return (
		<section className="tm-sheet exam-folder-browser">
			<h2 className="tm-heading">Thi thử theo chương</h2>
			<div className="exam-folder-toolbar">
				<nav className="exam-folder-breadcrumb" aria-label="Thư mục đề thi">
					<button type="button" onClick={() => navigateFolder(emptyFolder())}>Lớp {grade}</button>
					{chapter && <> / <button type="button" onClick={() => navigateFolder({ chapterId: chapter._id, lessonId: "" })}>{chapter.name}</button></>}
					{lesson && <> / <strong>{lesson.name}</strong></>}
				</nav>
				{isAdmin && !folders.error && !folders.loading && <div className="exam-folder-actions">
					{!lesson && <button type="button" className="tm-btn tm-btn--ghost" onClick={() => setAction("create")}>
						+ {chapter ? "Tạo bài" : "Tạo chương"}
					</button>}
					{chapter && <button type="button" className="tm-btn tm-btn--ghost" onClick={() => setAction("rename")}>Đổi tên</button>}
					<Link className="tm-btn tm-btn--primary" to={`/exams/create?${newExam}`}>+ Tạo đề tại đây</Link>
				</div>}
			</div>
			{action && <FolderNameForm key={action} {...{ action, chapter, lesson, grade }}
				onCancel={() => setAction("")} onSaved={(saved) => { folders.saveChapter(saved); setAction(""); }} />}
			{folders.loading ? <p className="tm-meta">Đang tải thư mục...</p>
				: folders.error ? <p role="alert">{folders.error} <button type="button" className="tm-textlink" onClick={folders.refresh}>Thử lại</button></p>
				: children.length > 0 ? (
					<div className="exam-folder-grid">
						{children.map((item) => <button type="button" className="exam-folder-card" key={item._id}
							onClick={() => navigateFolder(chapter ? { chapterId: chapter._id, lessonId: item._id } : { chapterId: item._id, lessonId: "" })}>
							<span className="exam-folder-icon" aria-hidden="true" />
							<span><strong>{item.name}</strong><small>{!chapter && `${item.lessons.length} bài · `}{count(item)} đề</small></span>
						</button>)}
					</div>
				) : !lesson && <p className="tm-meta">{chapter ? "Chưa có bài trong chương này." : "Chưa có thư mục chương của lớp này."}</p>}
		</section>
	);
}
