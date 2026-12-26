const getEloAward = (score) => {
	if (score >= 10) return 20;
	if (score >= 9.5) return 15;
	if (score >= 9) return 12;
	if (score >= 8) return 10;
	if (score >= 7) return 5;
	return 0;
};

const getAutomaticScore = (result) => Math.round((result.score - (result.essayScore ?? 0)) * 100) / 100;
const getResultEloAward = (result) => getEloAward(getAutomaticScore(result));

module.exports = { getEloAward, getAutomaticScore, getResultEloAward };
