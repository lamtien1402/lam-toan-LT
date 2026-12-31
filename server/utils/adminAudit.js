const AdminAuditEvent = require("../models/AdminAuditEvent");

async function recordAdminAction(actor, action, targetIds, { count, role, previousRole, enabled } = {}) {
	if (actor.role !== "admin") return;
	try {
		await AdminAuditEvent.create({ actor: actor._id, action, targetIds, count, role, previousRole, enabled });
	} catch (error) {
		// The business operation has already completed. Report audit storage failures separately.
		console.error("Admin audit write failed", { action, actor: String(actor._id), code: error.code || error.name });
	}
}

module.exports = recordAdminAction;
