const sharedConstants = require("../shared/constants.json");

module.exports = {
	ROLES: sharedConstants.roles,
	ADMIN_SESSION_MAX_SECONDS: 8 * 60 * 60,
	TEACHER_ROLES: sharedConstants.roleGroups.teachers,
	STUDENT_ROLES: sharedConstants.roleGroups.students,
	LEARNER_ROLES: sharedConstants.roleGroups.learners,
	VSAT_ROLES: sharedConstants.roleGroups.vsat,
	EXAM_HISTORY_ROLES: sharedConstants.roleGroups.examHistory,
	ADMIN_ROLES: sharedConstants.roleGroups.admins,
	GRADES: sharedConstants.grades,
	MCQ_OPTIONS: sharedConstants.mcqOptions,
	TF_OPTIONS: sharedConstants.tfOptions,
	TF_SUB_LABELS: sharedConstants.tfSubLabels,
	DEFAULT_PAGE_SIZE: sharedConstants.defaultPageSize,
	MIN_EMAIL_SEARCH_LENGTH: sharedConstants.minEmailSearchLength,
	MAX_BULK_PASSWORD_RESET: sharedConstants.maxBulkPasswordReset,
	MAX_UPLOAD_SIZE_BYTES: sharedConstants.maxUploadSizeBytes,
	ALLOWED_MATERIAL_EXTENSIONS: sharedConstants.allowedMaterialExtensions,
	WORD_MATERIAL_EXTENSIONS: sharedConstants.wordMaterialExtensions,
	MIN_SCORE_FOR_ANSWERS: sharedConstants.minScoreForAnswers,
};
