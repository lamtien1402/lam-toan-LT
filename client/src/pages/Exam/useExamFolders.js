import { useEffect, useState } from "react";
import axiosClient from "../../services/axiosClient";
import { getErrorMessage } from "../../services/apiError";

export const emptyFolder = () => ({ chapterId: "", lessonId: "" });

export const folderLabel = (chapters, folder) => {
	const chapter = chapters.find((entry) => entry._id === folder.chapterId);
	return [chapter?.name, chapter?.lessons.find((item) => item._id === folder.lessonId)?.name].filter(Boolean).join(" / ");
};

export default function useExamFolders(enabled = true) {
	const [result, setResult] = useState(null);
	const [revision, setRevision] = useState(0);
	useEffect(() => {
		if (!enabled) return undefined;
		let current = true;
		axiosClient.get("/exams/folders")
			.then(({ data }) => { if (current) setResult({ chapters: data }); })
			.catch((error) => {
				if (current) setResult({ error: getErrorMessage(error, "Không tải được thư mục đề thi") });
			});
		return () => { current = false; };
	}, [enabled, revision]);

	function refresh() {
		setResult(null);
		setRevision((previous) => previous + 1);
	}

	function saveChapter(chapter) {
		setResult((previous) => {
			const chapters = previous?.chapters || [];
			return {
				chapters: chapters.some((item) => item._id === chapter._id)
					? chapters.map((item) => item._id === chapter._id ? chapter : item)
					: [...chapters, chapter],
			};
		});
	}

	return { chapters: result?.chapters || [], loading: enabled && !result, error: result?.error, refresh, saveChapter };
}
