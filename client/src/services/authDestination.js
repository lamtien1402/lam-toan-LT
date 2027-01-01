export function authDestination(value) {
	if (typeof value !== "string" || !/^\/(?![/\\])/.test(value) || /[\r\n\t]/.test(value)) return "/";
	return value;
}
