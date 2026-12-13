const { HttpError } = require("./http");

const assertGradeAccess = (
	user,
	resourceGrade,
	{ resourceName, action, requireGrade = false },
) => {
	if (user?.role !== "student") return;
	if (resourceGrade == null && !requireGrade) return;

	if (user.grade == null) {
		throw new HttpError(
			403,
			`Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể ${action}.`,
		);
	}

	if (Number(user.grade) !== Number(resourceGrade)) {
		throw new HttpError(
			403,
			`${resourceName} dành cho lớp ${resourceGrade}; tài khoản của bạn thuộc lớp ${user.grade} nên không thể ${action}.`,
		);
	}
};

module.exports = assertGradeAccess;
