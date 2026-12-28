export function vsatTopicLocation(search) {
	const topic = new URLSearchParams(search).get("topic");
	if (!topic || !/^(general|[a-f0-9]{24})$/i.test(topic)) {
		return { listPath: "/vsat", topicQuery: "" };
	}
	return { listPath: `/vsat/topics/${topic}`, topicQuery: `?topic=${topic}` };
}
