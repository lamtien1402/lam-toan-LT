// Icon nét vẽ dạng inline SVG nên không cần cài thêm thư viện
const ICONS = {
	home: "M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20",
	materials:
		"M12 6.5C10.2 5 7.6 4.5 4 4.5v14c3.6 0 6.2.5 8 2 1.8-1.5 4.4-2 8-2v-14c-3.6 0-6.2.5-8 2Zm0 0v14",
	exams: "M7 3.5h7.5L19 8v12.5H7A2 2 0 0 1 5 18.5v-13a2 2 0 0 1 2-2ZM14 3.5V8.5h5M9 13h6M9 16.5h6",
	results: "M4 20.5h16M7 17v-5M12 17V6M17 17V9.5",
	leaderboard: "M4 20h16M6 16h3v4H6zM10.5 11h3v9h-3zM15 6h3v14h-3z",
	chemistry: "M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M8 15h8",
	physics: "M12 3v18M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3 6.3 17.7M12 3l2 2m-2-2-2 2m2 16 2-2m-2 2-2-2",
	questions:
		"M12 3.5 21 8l-9 4.5L3 8l9-4.5ZM3 12.5l9 4.5 9-4.5M3 17l9 4.5 9-4.5",
	tower: "M12 3 4 20h16L12 3Zm0 0v17M8.3 12h7.4M6.3 16h11.4",
	create: "M7 3.5h7.5L19 8v12.5H7A2 2 0 0 1 5 18.5v-13a2 2 0 0 1 2-2ZM14 3.5V8.5h5M12 11.5v6M9 14.5h6",
	menu: "M4 7h16M4 12h16M4 17h16",
	close: "M6 6l12 12M18 6 6 18",
	logout: "M14.5 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20h8M10.5 12H20M16.5 8.5 20 12l-3.5 3.5",
	upload: "M12 16V5M7.5 9.5 12 5l4.5 4.5M4.5 15.5v3A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5v-3",
	check: "M5 12.5 10 17.5 19 7",
	edit: "M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 7.5l3 3",
	profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 20.5c.6-3.8 3.4-6 7-6s6.4 2.2 7 6",
};

const Icon = ({ name }) => (
	<svg
		className="tm-icon"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth="1.8"
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true">
		<path d={ICONS[name]} />
	</svg>
);

export default Icon;
