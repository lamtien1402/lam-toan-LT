const { HttpError } = require("./http");

const assertGradeAccess = (
	user,
	resourceGrade,
	{ resourceName, action, requireGrade = false, allGrades = false },
) => {
	if (!["student", "vsat"].includes(user?.role)) return;
	if (allGrades === true) return;
	if (resourceGrade == null && !requireGrade) return;
	const userGrade = user.role === "vsat" ? 12 : user.grade;

	if (userGrade == null) {
		throw new HttpError(
			403,
			`Tài khoản của bạn chưa được admin gán khối lớp nên chưa thể ${action}.`,
		);
	}

	if (Number(userGrade) !== Number(resourceGrade)) {
		throw new HttpError(
			403,
			`${resourceName} dành cho lớp ${resourceGrade}; tài khoản của bạn thuộc lớp ${userGrade} nên không thể ${action}.`,
		);
	}
};

module.exports = assertGradeAccess;
