const app = require("./app");
const db = require("./config/dbConnect");

const PORT = process.env.PORT || 5000;

db.connect()
	.then(() => {
		// Express 5 truyền lỗi lắng nghe (như trùng cổng) vào callback
		app.listen(PORT, (error) => {
			if (error) {
				console.error(`Không thể mở port ${PORT}: ${error.message}`);
				process.exit(1);
			}
			console.log(`Server chạy tại port ${PORT}`);
		});
	})
	.catch((error) => {
		console.error(error.message);
		process.exit(1);
	});
