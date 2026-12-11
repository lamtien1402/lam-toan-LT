// Coi nội dung người dùng gõ là chữ thường, không phải biểu thức chính quy
const escapeRegex = (value) =>
	String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = escapeRegex;
