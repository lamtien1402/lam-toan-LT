const windowMs = 5 * 60 * 1000;
const maxClients = 10000;

function authThrottle(limit) {
	const clients = new Map();
	let nextCleanup = 0;

	return (req, res, next) => {
		const now = Date.now();
		if (now >= nextCleanup) {
			for (const [ip, entry] of clients) {
				if (entry.until <= now) clients.delete(ip);
			}
			nextCleanup = now + windowMs;
		}

		const ip = req.ip;
		let entry = clients.get(ip);
		if (!entry || entry.until <= now) {
			if (!entry && clients.size >= maxClients) {
				res.set("Retry-After", String(Math.max(1, Math.ceil((nextCleanup - now) / 1000))));
				return res.status(429).json({ message: "Hệ thống đang nhận quá nhiều yêu cầu. Vui lòng thử lại sau." });
			}
			entry = { count: 0, until: now + windowMs };
			clients.set(ip, entry);
		}

		if (entry.count >= limit) {
			res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
			return res.status(429).json({ message: "Có quá nhiều yêu cầu. Vui lòng thử lại sau vài phút." });
		}
		entry.count += 1;
		next();
	};
}

module.exports = authThrottle;
