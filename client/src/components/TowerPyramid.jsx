import { useId } from "react";

const TowerPyramid = ({ floors = 4, passed = 0, accent = "#e69c4b", large = false }) => {
	const gradientId = `tower-sand-${useId().replaceAll(":", "")}`;
	return <svg
		className={large ? "tower-art tower-art--large" : "tower-art"}
		viewBox="0 0 240 190"
		role="img"
		aria-label={`${passed} trên ${floors} tầng đã vượt qua`}>
		<defs>
			<linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
				<stop offset="0" stopColor={accent} />
				<stop offset="1" stopColor="#f7d28a" />
			</linearGradient>
		</defs>
		<circle cx="183" cy="43" r="20" fill="#fff3c8" opacity="0.9" />
		<path d="M28 163h184" stroke="#ffffff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
		<path d="M120 22 50 158h140L120 22Z" fill={`url(#${gradientId})`} opacity=".92" />
		<path d="m120 22-70 136h70V22Z" fill="#fff" opacity=".13" />
		{Array.from({ length: floors }, (_, index) => {
			const y = 45 + index * (105 / floors);
			const half = 10 + index * (51 / floors);
			return (
				<g key={index}>
					<path d={`M${120 - half} ${y}h${half * 2}`} stroke="white" strokeOpacity=".88" strokeWidth="2.5" strokeLinecap="round" />
					{index >= floors - passed && <circle cx="120" cy={y - 5} r="3.1" fill="#fff" />}
				</g>
			);
		})}
		<path d="M120 21v-9m-5 5 5-5 5 5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
	</svg>;
};

export default TowerPyramid;
