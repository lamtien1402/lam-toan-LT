import sharedConstants from "../../shared/constants.json";

export const GRADES = sharedConstants.grades;
export const TEACHER_ROLES = sharedConstants.roleGroups.teachers;
export const STUDENT_ROLES = sharedConstants.roleGroups.students;
export const LEARNER_ROLES = sharedConstants.roleGroups.learners;
export const VSAT_ROLES = sharedConstants.roleGroups.vsat;
export const EXAM_HISTORY_ROLES = sharedConstants.roleGroups.examHistory ?? STUDENT_ROLES;
export const ADMIN_ROLES = sharedConstants.roleGroups.admins;
export const ROLE_LABELS = sharedConstants.roleLabels;
export const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({
	value,
	label,
}));
export const MCQ_OPTIONS = sharedConstants.mcqOptions;
export const TF_OPTIONS = sharedConstants.tfOptions;
export const TF_SUB_LABELS = sharedConstants.tfSubLabels;
export const DEFAULT_PAGE_SIZE = sharedConstants.defaultPageSize;
export const MIN_EMAIL_SEARCH_LENGTH = sharedConstants.minEmailSearchLength;
export const MAX_BULK_PASSWORD_RESET = sharedConstants.maxBulkPasswordReset;
export const MAX_UPLOAD_SIZE_BYTES = sharedConstants.maxUploadSizeBytes;
export const MAX_UPLOAD_SIZE_MB = MAX_UPLOAD_SIZE_BYTES / 1024 / 1024;
export const ALLOWED_MATERIAL_EXTENSIONS = sharedConstants.allowedMaterialExtensions;
export const MIN_SCORE_FOR_ANSWERS = sharedConstants.minScoreForAnswers;

export const DIFFICULTY_LABELS = {
	easy: "Dễ",
	medium: "Vừa",
	hard: "Khó",
};

const DIFFICULTY_HINTS = {
	easy: "Nhận biết",
	medium: "Thông hiểu",
	hard: "Vận dụng",
};

export const DIFFICULTY_OPTIONS = Object.entries(DIFFICULTY_LABELS).map(
	([value, label]) => ({
		value,
		label: `${label} (${DIFFICULTY_HINTS[value]})`,
	}),
);

export const formatDuration = (seconds = 0) =>
	`${Math.floor(seconds / 60)} phút ${seconds % 60} giây`;

export const formatDate = (value) =>
	new Date(value).toLocaleDateString("vi-VN");

// Giáo viên chỉ quản lý nội dung của mình, admin quản lý tất cả
export const canManage = (user, ownerId) =>
	user?.role === "admin" || (Boolean(ownerId) && ownerId === user?._id);
